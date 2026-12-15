#nullable enable

using Microsoft.EntityFrameworkCore;
using SmartCityAccra.Api.Data;
using SmartCityAccra.Api.Models;
using SmartCityAccra.Api.Services;
using SmartCityAccra.Api.Simulation;
using SmartCityAccra.Api.Sms;

namespace SmartCityAccra.Api.Alerts;

public sealed record AlertDto(
    string Id,
    string Kind,
    string Domain,
    string Tone,
    string Title,
    string Detail,
    string ZoneId,
    string Place,
    string Status,
    DateTimeOffset FirstSeenUtc,
    DateTimeOffset? ClosedAtUtc,
    string AssignedTo,
    bool Mine,
    string? LastStep,
    DateTimeOffset? LastStepAtUtc,
    IReadOnlyList<string> Actions);

public sealed record AlertStepDto(string Action, string Text, string By, DateTimeOffset AtUtc);

public sealed record AlertDetailDto(AlertDto Alert, IReadOnlyList<AlertStepDto> History);

/// <summary>Open alerts in all, how many need action now, how many are mine, and open alerts per kind (energy, flood, bin, report).</summary>
public sealed record AlertCountsDto(int Open, int Act, int Mine, IReadOnlyDictionary<string, int> ByKind);

public sealed record AlertActionRequest(string? Action, string? Team, string? Note);

/// <summary>Who is acting: the staff list id and name of a signed-in official, or none.</summary>
public sealed record AlertActor(int? StaffId, string Name, ActorContext Context);

/// <summary>
/// Raises, keeps and closes the staff alerts. Each read compares what the readings flag now with the stored alerts:
/// new flags open an alert (first seen now), flags that went away close it as cleared, and what staff did stays.
/// </summary>
public sealed class AlertService(
    SmartCityDbContext db,
    ISmartCityStore store,
    CitySimulator simulator,
    SmsService sms,
    TimeProvider clock,
    ILogger<AlertService> logger)
{
    public const string System = "City system";

    /// <summary>What staff can do, by alert kind. Drain crews and resident texts only make sense for some.</summary>
    public static IReadOnlyList<string> ActionsFor(string kind) => kind switch
    {
        "flood" => ["dispatch_crew", "warn_sms", "assign_me", "resolve", "dismiss"],
        "air" => ["warn_sms", "assign_me", "resolve", "dismiss"],
        "energy" => ["send_team", "work_order", "assign_me", "dismiss", "resolve"],
        _ => ["send_team", "assign_me", "resolve", "dismiss"],
    };

    public static string DomainFor(string kind) => kind switch
    {
        "energy" => "Energy",
        "traffic" => "Traffic",
        "bin" => "Waste",
        "flood" => "Flooding",
        "air" => "Air",
        _ => "Resident report",
    };

    private sealed record Candidate(string Id, string Kind, string SourceId, string ZoneId, string Tone, string Title, string Detail, DateTimeOffset? Since);

    private static readonly string[] Closed = ["resolved", "dismissed", "cleared"];

    public async Task<IReadOnlyList<AlertDto>> ListAsync(string view, AlertActor actor, CancellationToken ct)
    {
        await SyncAsync(ct);
        var rows = await db.CityAlerts.AsNoTracking().ToListAsync(ct);
        IEnumerable<CityAlertEntity> shown = view switch
        {
            "closed" or "resolved" => rows.Where(r => Closed.Contains(r.Status)).OrderByDescending(r => r.ClosedAtUtc).Take(40),
            "mine" => OpenFirst(rows.Where(r => r.Status == "open" && actor.StaffId is { } me && r.AssignedStaffId == me)),
            _ => OpenFirst(rows.Where(r => r.Status == "open")),
        };
        var list = shown.ToList();
        var ids = list.Select(r => r.AlertId).ToList();
        var steps = (await db.CityAlertActions.AsNoTracking().Where(a => ids.Contains(a.AlertId)).ToListAsync(ct))
            .GroupBy(a => a.AlertId)
            .ToDictionary(g => g.Key, g => g.OrderByDescending(a => a.AtUtc).ThenByDescending(a => a.Id).First());
        return list.Select(r => ToDto(r, actor, steps.GetValueOrDefault(r.AlertId))).ToList();
    }

    public async Task<AlertCountsDto> CountsAsync(AlertActor actor, CancellationToken ct)
    {
        await SyncAsync(ct);
        var open = await db.CityAlerts.AsNoTracking().Where(r => r.Status == "open").ToListAsync(ct);
        return new AlertCountsDto(
            open.Count,
            open.Count(r => r.Tone == "act"),
            open.Count(r => actor.StaffId is { } me && r.AssignedStaffId == me),
            open.GroupBy(r => r.Kind).ToDictionary(g => g.Key, g => g.Count()));
    }

    public async Task<AlertDetailDto?> DetailAsync(string id, AlertActor actor, CancellationToken ct)
    {
        var row = await db.CityAlerts.AsNoTracking().FirstOrDefaultAsync(r => r.AlertId == id, ct);
        if (row is null)
        {
            return null;
        }
        var history = (await db.CityAlertActions.AsNoTracking().Where(a => a.AlertId == id).ToListAsync(ct))
            .OrderByDescending(a => a.AtUtc).ThenByDescending(a => a.Id)
            .Select(a => new AlertStepDto(a.Action, a.Text, a.By, a.AtUtc))
            .ToList();
        var last = history.FirstOrDefault();
        return new AlertDetailDto(
            ToDto(row, actor, last is null ? null : new CityAlertActionEntity { Text = last.Text, AtUtc = last.AtUtc }),
            history);
    }

    /// <summary>Does what staff asked and records it. Returns the alert after, or an error and its HTTP status.</summary>
    public async Task<(AlertDetailDto? Result, string? Error, int Status)> ActAsync(string id, AlertActionRequest request, AlertActor actor, CancellationToken ct)
    {
        var row = await db.CityAlerts.FirstOrDefaultAsync(r => r.AlertId == id, ct);
        if (row is null)
        {
            return (null, "No such alert.", StatusCodes.Status404NotFound);
        }
        var action = request.Action?.Trim().ToLowerInvariant() ?? "";
        var allowed = ActionsFor(row.Kind).Append("reopen").ToList();
        if (!allowed.Contains(action))
        {
            return (null, $"For this alert the action must be one of {string.Join(", ", allowed)}.", StatusCodes.Status400BadRequest);
        }
        if (action != "reopen" && row.Status != "open")
        {
            return (null, "This alert is already closed. Open it again first.", StatusCodes.Status409Conflict);
        }
        var team = Clip(request.Team, 60);
        var note = Clip(request.Note, 200);
        var now = clock.GetUtcNow();
        var place = SmsService.AreaName(row.ZoneId);
        string text;

        switch (action)
        {
            case "assign_me":
                if (actor.StaffId is null)
                {
                    return (null, "Sign in with your staff number to take an alert.", StatusCodes.Status403Forbidden);
                }
                row.AssignedStaffId = actor.StaffId;
                row.AssignedTo = actor.Name;
                text = $"Assigned to {actor.Name}";
                break;

            case "send_team":
                if (team.Length == 0)
                {
                    return (null, "Pick the team to send it to.", StatusCodes.Status400BadRequest);
                }
                row.AssignedStaffId = null;
                row.AssignedTo = team;
                text = $"Sent to {team}";
                break;

            case "work_order":
                {
                    var day = now.UtcDateTime.ToString("yyyyMMdd");
                    var today = await db.CityAlertActions.AsNoTracking().CountAsync(a => a.Action == "work_order" && a.Text.Contains("WO-" + day), ct);
                    var number = $"WO-{day}-{today + 1:D3}";
                    text = team.Length > 0 ? $"Work order {number} created for {team}" : $"Work order {number} created";
                    if (team.Length > 0)
                    {
                        row.AssignedStaffId = null;
                        row.AssignedTo = team;
                    }
                    break;
                }

            case "dispatch_crew":
                {
                    var crew = team.Length > 0 ? team : "AMA drain crew";
                    var drain = SimCatalog.Drains.FirstOrDefault(d => d.Id == row.SourceId);
                    if (drain is null)
                    {
                        return (null, "This alert is not about a drain.", StatusCodes.Status400BadRequest);
                    }
                    if (!simulator.SendDrainCrew(drain.Id, crew))
                    {
                        return (null, $"A crew is already at {drain.Name}, or the drain readings have stopped.", StatusCodes.Status409Conflict);
                    }
                    row.AssignedStaffId = null;
                    row.AssignedTo = crew;
                    text = $"{crew} sent to clear {drain.Name} drain";
                    break;
                }

            case "warn_sms":
                {
                    var (sent, error) = await sms.SendAlertAsync(new SmsAlertRequest(row.Kind, row.ZoneId, null), actor.Context, ct);
                    if (error is not null)
                    {
                        return (null, error, StatusCodes.Status400BadRequest);
                    }
                    var who = sent!.Recipients == 1 ? "1 resident" : $"{sent.Recipients} residents";
                    text = sent.Recipients == 0
                        ? $"No residents are signed up for texts in {place} yet, so no text went out"
                        : sent.Live
                            ? $"Texted {sent.Delivered} of {who} signed up in {place}"
                            : $"{who} signed up in {place} would get a text, but no text gateway is set up, so none went out";
                    break;
                }

            case "resolve":
                row.Status = "resolved";
                row.ClosedAtUtc = now;
                text = $"Resolved by {actor.Name}";
                if (row.Kind == "report")
                {
                    await ResolveReportAsync(row.SourceId, actor.Context, now, ct);
                }
                break;

            case "dismiss":
                row.Status = "dismissed";
                row.ClosedAtUtc = now;
                text = $"Marked not a problem by {actor.Name}";
                break;

            default: // reopen
                if (row.Status == "open")
                {
                    return (null, "This alert is already open.", StatusCodes.Status409Conflict);
                }
                row.Status = "open";
                row.ClosedAtUtc = null;
                text = $"Opened again by {actor.Name}";
                break;
        }

        if (note.Length > 0)
        {
            text += $". Note: {note}";
        }
        row.UpdatedAtUtc = now;
        db.CityAlertActions.Add(new CityAlertActionEntity { AlertId = row.AlertId, Action = action, Text = text, By = actor.Name, AtUtc = now });
        db.AuditLogs.Add(new AuditLogEntity
        {
            ActorId = actor.Context.ActorId,
            ActorRole = actor.Context.ActorRole,
            Action = "ALERT_" + action.ToUpperInvariant(),
            TargetId = row.AlertId,
            Details = text,
            TimestampUtc = now,
        });
        await db.SaveChangesAsync(ct);
        return (await DetailAsync(row.AlertId, actor, ct), null, StatusCodes.Status200OK);
    }

    private async Task ResolveReportAsync(string reportId, ActorContext actor, DateTimeOffset now, CancellationToken ct)
    {
        var report = await db.CitizenReports.FirstOrDefaultAsync(r => r.ReportId == reportId, ct);
        if (report is null || report.Status == "resolved")
        {
            return;
        }
        report.Status = "resolved";
        report.UpdatedAtUtc = now;
        db.AuditLogs.Add(new AuditLogEntity
        {
            ActorId = actor.ActorId,
            ActorRole = actor.ActorRole,
            Action = "CITIZEN_REPORT_STATUS_UPDATED",
            TargetId = report.ReportId,
            Details = "Status set to resolved (from its alert)",
            TimestampUtc = now,
        });
    }

    /// <summary>Brings the stored alerts in line with what the readings flag right now.</summary>
    public async Task SyncAsync(CancellationToken ct)
    {
        var (candidates, simKnown) = await CandidatesAsync(ct);
        var now = clock.GetUtcNow();
        var rows = await db.CityAlerts.ToListAsync(ct);
        var byId = rows.ToDictionary(r => r.AlertId);
        var flagged = candidates.ToDictionary(c => c.Id);

        foreach (var c in candidates)
        {
            if (!byId.TryGetValue(c.Id, out var row))
            {
                row = new CityAlertEntity { AlertId = c.Id, Kind = c.Kind, SourceId = c.SourceId, FirstSeenUtc = c.Since ?? now };
                db.CityAlerts.Add(row);
                byId[c.Id] = row;
                Copy(c, row, now);
                Step(row.AlertId, "raised", "Alert raised: " + c.Title, now);
                continue;
            }
            if (row.Status == "open")
            {
                Copy(c, row, now);
            }
            else if (!row.SourceActive)
            {
                // Closed, the readings went back to normal, and now they flag it again: a new occurrence.
                row.Status = "open";
                row.ClosedAtUtc = null;
                row.AssignedStaffId = null;
                row.AssignedTo = "";
                row.FirstSeenUtc = now;
                Copy(c, row, now);
                Step(row.AlertId, "raised", "Raised again: " + c.Title, now);
            }
            row.SourceActive = true;
        }

        foreach (var row in rows.Where(r => !flagged.ContainsKey(r.AlertId)))
        {
            // Drains and air come from this instance's simulator; if it never ran here, leave those alerts as they are.
            if (row.Kind is "flood" or "air" && !simKnown)
            {
                continue;
            }
            if (row.Status == "open")
            {
                row.Status = "cleared";
                row.ClosedAtUtc = now;
                row.UpdatedAtUtc = now;
                Step(row.AlertId, "cleared", row.Kind == "report" ? "Report marked resolved" : "Readings back to normal", now);
            }
            row.SourceActive = false;
        }

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex)
        {
            // Two reads raced to raise the same alert; the other one saved it. The next read sees it.
            logger.LogInformation(ex, "Alert sync raced with another request");
            db.ChangeTracker.Clear();
        }
    }

    private void Step(string alertId, string action, string text, DateTimeOffset at) =>
        db.CityAlertActions.Add(new CityAlertActionEntity { AlertId = alertId, Action = action, Text = Clip(text, 300), By = System, AtUtc = at });

    private static void Copy(Candidate c, CityAlertEntity row, DateTimeOffset now)
    {
        if (row.Tone != c.Tone || row.Title != c.Title || row.Detail != c.Detail || row.ZoneId != c.ZoneId)
        {
            row.Tone = c.Tone;
            row.Title = Clip(c.Title, 160);
            row.Detail = Clip(c.Detail, 400);
            row.ZoneId = c.ZoneId;
            row.UpdatedAtUtc = now;
        }
    }

    private async Task<(List<Candidate> Candidates, bool SimKnown)> CandidatesAsync(CancellationToken ct)
    {
        var list = new List<Candidate>();

        var reports = await db.CitizenReports.AsNoTracking().Where(r => r.Status != "resolved").ToListAsync(ct);
        list.AddRange(reports.Select(r => new Candidate(
            $"report-{r.ReportId}", "report", r.ReportId, r.ZoneId, "watch",
            $"Resident report #{r.ReportId}: {r.Label}",
            string.Join(". ", new[] { r.Place, r.Notes }.Where(s => !string.IsNullOrWhiteSpace(s))),
            r.SentAtUtc)));

        foreach (var f in await store.GetEnergyStatesAsync(ct))
        {
            if (f.LossOrFaultDetected)
            {
                var gapPct = f.EstimatedKw <= 0 ? 0 : (f.EstimatedKw - f.MeasuredKw) / f.EstimatedKw * 100;
                list.Add(new Candidate($"energy-{f.FeederId}", "energy", f.FeederId, f.ZoneId, f.NormalizedResidual >= 4 ? "act" : "watch",
                    $"Feeder {f.FeederId} meter reads {gapPct:F0}% below the estimated load",
                    $"Metered {f.MeasuredKw:F1} kW against an estimated {f.EstimatedKw:F1} kW, voltage {f.EstimatedVoltageV:F0} V. Possible illegal tap or a failing meter.",
                    null));
            }
            else if (f.EstimatedVoltageV < 212)
            {
                list.Add(new Candidate($"energy-{f.FeederId}", "energy", f.FeederId, f.ZoneId, "watch",
                    $"Voltage low on feeder {f.FeederId} ({f.EstimatedVoltageV:F0} V)",
                    $"Below the 212 V floor at {f.EstimatedKw:F1} kW of load.",
                    null));
            }
        }

        foreach (var t in await store.GetTrafficStatesAsync(ct))
        {
            if (t.CongestionLevel.Equals("SEVERE", StringComparison.OrdinalIgnoreCase))
            {
                list.Add(new Candidate($"traffic-{t.ZoneId}", "traffic", t.ZoneId, t.ZoneId, "act",
                    $"{t.CorridorName} jammed at {t.EstimatedSpeedKmh:F0} km/h",
                    $"About {t.EstimatedVehicleCount:F0} vehicles. The plan gives the busy road {t.RecommendedGreenSplitSec} s of green.",
                    null));
            }
        }

        foreach (var b in await store.GetBinsAsync(null, ct))
        {
            if (b.FillPct >= 90)
            {
                list.Add(new Candidate($"bin-{b.BinId}", "bin", b.BinId, b.ZoneId, b.FillPct >= 98 ? "act" : "watch",
                    $"Bin {b.BinId} is {b.FillPct:F0}% full",
                    b.BatteryPct < 20 ? $"Sensor battery at {b.BatteryPct:F0}%." : "Waiting for the next truck.",
                    null));
            }
        }

        var live = simulator.Live();
        if (live.Simulated)
        {
            foreach (var i in live.Incidents.Where(i => i.Kind is "flood" or "air"))
            {
                // Flood alerts are per drain; the simulator puts a flood incident on its drain's spot.
                var sourceId = i.Kind == "flood"
                    ? SimCatalog.Drains.FirstOrDefault(d => Math.Abs(d.Lat - i.Lat) < 1e-6 && Math.Abs(d.Lng - i.Lng) < 1e-6)?.Id ?? i.ZoneId
                    : i.ZoneId;
                list.Add(new Candidate($"{i.Kind}-{sourceId}", i.Kind, sourceId, i.ZoneId, i.Severity == "act" ? "act" : "watch", i.Title, i.Detail, null));
            }
        }

        // One alert per id, the worst kept, in case two sources name the same thing.
        var unique = list.GroupBy(c => c.Id).Select(g => g.OrderByDescending(c => c.Tone == "act").First()).ToList();
        return (unique, live.Simulated);
    }

    private static IEnumerable<CityAlertEntity> OpenFirst(IEnumerable<CityAlertEntity> rows) =>
        rows.OrderByDescending(r => r.Tone == "act").ThenByDescending(r => r.FirstSeenUtc);

    private static AlertDto ToDto(CityAlertEntity r, AlertActor actor, CityAlertActionEntity? last) =>
        new(r.AlertId, r.Kind, DomainFor(r.Kind), Closed.Contains(r.Status) ? "good" : r.Tone, r.Title, r.Detail, r.ZoneId,
            SmsService.AreaName(r.ZoneId), r.Status, r.FirstSeenUtc, r.ClosedAtUtc, r.AssignedTo,
            actor.StaffId is { } me && r.AssignedStaffId == me, last?.Text, last?.AtUtc,
            r.Status == "open" ? ActionsFor(r.Kind) : ["reopen"]);

    private static string Clip(string? value, int max)
    {
        var v = value?.Trim() ?? "";
        return v.Length > max ? v[..max] : v;
    }
}
