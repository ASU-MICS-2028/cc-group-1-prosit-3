#nullable enable

using System.Globalization;
using Microsoft.EntityFrameworkCore;
using SmartCityAccra.Api.Data;
using SmartCityAccra.Api.Models;

namespace SmartCityAccra.Api.Services;

/// <summary>Air quality, planning scenarios, proposals and votes, and SDG 11 figures (issue #33, Tier 1 and 2).</summary>
public interface ICivicStore
{
    Task EnsureSeededAsync(CancellationToken ct);
    Task<IReadOnlyList<AirStationDto>> GetAirStationsAsync(CancellationToken ct);
    Task<AirForecastDto?> GetAirForecastAsync(string station, CancellationToken ct);
    Task<AirStationDto?> RecordAirReadingAsync(AirReadingRequest reading, ActorContext actor, CancellationToken ct);
    Task<IReadOnlyList<PlanningScenarioDto>> GetScenariosAsync(ActorContext actor, CancellationToken ct);
    Task<(PlanningScenarioDto? Scenario, string? Error)> SaveScenarioAsync(CreateScenarioRequest request, ActorContext actor, CancellationToken ct);
    Task<IReadOnlyList<ProposalDto>> GetProposalsAsync(string? status, ActorContext actor, CancellationToken ct);
    Task<ProposalDto?> GetProposalAsync(string proposalId, ActorContext actor, CancellationToken ct);
    Task<(ProposalDto? Proposal, string? Error, bool NotFound)> CastVoteAsync(string proposalId, CastVoteRequest request, ActorContext actor, CancellationToken ct);
    Task<Sdg11ReportDto> GetSdg11Async(CancellationToken ct);
}

public sealed class CivicStore(SmartCityDbContext db, IAirQualityFeed feed, TimeProvider clock) : ICivicStore
{
    public static readonly IReadOnlySet<string> VoteChoices = new HashSet<string>(StringComparer.Ordinal) { "yes", "no", "not_sure" };
    private static readonly TimeSpan StaleAfter = TimeSpan.FromMinutes(30);

    // Factors for the next 12 hours when no hourly forecast is available: harmattan dust peaks in
    // the afternoon and settles after dark (from the design spec's sample day).
    private static readonly double[] DiurnalFactors = [1.0, 1.07, 0.91, 0.67, 0.51];

    public async Task EnsureSeededAsync(CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        if (!await db.AirStations.AnyAsync(ct))
        {
            db.AirStations.AddRange(
                Station("AQ_EAST_LEGON", "EAST_LEGON", "East Legon", 5.6358, -0.1614, 86, 31.0, "Watch", "Normal", 3),
                Station("AQ_CIRCLE", "CIRCLE", "Kwame Nkrumah Circle", 5.5698, -0.2165, 112, 40.4, "Watch", "Loud", 2),
                Station("AQ_MAKOLA", "MAKOLA", "Makola", 5.5476, -0.2072, 104, 37.2, "High", "Loud", 2),
                Station("AQ_OSU", "OSU", "Osu", 5.5560, -0.1816, 78, 25.1, "Low", "Normal", 2),
                Station("AQ_MADINA", "MADINA", "Madina", 5.6798, -0.1669, 95, 33.5, "Watch", "Normal", 1),
                Station("AQ_SPINTEX", "SPINTEX", "Spintex", 5.6327, -0.1012, 74, 23.8, "Low", "Normal", 1),
                Station("AQ_AIRPORT", "AIRPORT", "Airport", 5.6052, -0.1718, 69, 21.0, "Low", "Normal", 2),
                Station("AQ_TEMA", "TEMA", "Tema", 5.6698, -0.0166, 88, 29.9, "Watch", "Normal", 2));
        }

        if (!await db.PlanningScenarios.AnyAsync(ct))
        {
            db.PlanningScenarios.AddRange(
                Scenario("SCN_BRT_KASOA", "BRT line, Circle to Kasoa", "Akosua Mensah", "2035", "Commute from Kasoa −24 min", "With residents", "/planning/compare", 1),
                Scenario("SCN_BASELINE_2040", "Population if trends continue", "AI baseline", "2040", "Accra +1.4 million people", "Baseline", "/planning/growth", 2),
                Scenario("SCN_ODAW_DRAINS", "Drain upgrade, Odaw basin", "Kwame Boateng", "2030", "Homes flooded each year −62%", "Approved, 3 Nov", "", 3),
                Scenario("SCN_KANESHIE_LORRY", "Move Kaneshie lorry park", "Ama Owusu", "2032", "Market congestion −30%, 400 traders moved", "Draft", "", 4),
                Scenario("SCN_SCHOOL_SOLAR", "Solar on all AMA schools", "Akosua Mensah", "2030", "Grid demand −11 MW at noon", "Draft", "", 5),
                Scenario("SCN_ADABRAKA_6", "Allow 6 storeys in Adabraka", "Planning office", "2040", "Homes for 38,000 more people", "Turned down", "", 6));
        }

        if (!await db.Proposals.AnyAsync(ct))
        {
            db.Proposals.AddRange(
                Open("circle-bus-priority", "Traffic lights · Circle", "Should buses get the first green at Circle?", new DateTimeOffset(2026, 12, 18, 23, 59, 0, TimeSpan.Zero), 412, "", "/community/proposal", 1),
                Open("madina-night-bins", "Bin routes · Madina", "May bin trucks work at night to avoid traffic?", new DateTimeOffset(2026, 12, 20, 23, 59, 0, TimeSpan.Zero), 226, "Trucks are loud after 22:00", "/community/discussion", 2),
                Open("night-water-pressure", "Water · All areas", "May the AI lower water pressure at night to cut leaks?", new DateTimeOffset(2027, 1, 3, 23, 59, 0, TimeSpan.Zero), 98, "Upstairs taps may run slower", "/community/discussion", 3),
                Decided("pedestrian-20s", "Traffic lights · 8 junctions", "Pedestrians always get at least 20 seconds to cross", 68, "Live since 25 Nov", 1340, "/community/result", 4),
                Decided("school-bins-first", "Bin routes · All areas", "Bins near schools emptied first", null, "Live", 980, "/community/result", 5),
                Decided("no-clinic-cuts", "Power · All areas", "No AI power cuts to clinics", null, "Live", 2210, "/community/result", 6),
                Decided("quiet-flood-sms", "Flood SMS · East Legon", "Quiet flood SMS at night unless severe", 64, "Live since 9 Dec", 760, "/community/neighbourhood", 7),
                Decided("adabraka-6-storeys", "Building · Adabraka", "Allow 6 storeys in Adabraka", 41, "Not adopted", 1905, "/community/result", 8));
        }

        if (!await db.SdgIndicators.AnyAsync(ct))
        {
            db.SdgIndicators.AddRange(
                Sdg("11.1-water", "11.1", "Homes with safe water and sanitation", "72%", "Goal 90% by 2030; 68% in 2023", "behind", 72.0 / 90 * 100, 1),
                Sdg("11.2-transit", "11.2", "People within 500 m of public transport", "61%", "Goal 80%; BRT plan would add 9 points", "behind", 61.0 / 80 * 100, 2),
                Sdg("11.3-participation", "11.3", "Residents taking part in city decisions", "8,920", "Votes this month; 31 of 39 neighbourhoods", "on_track", 31.0 / 39 * 100, 3),
                Sdg("11.5-floods", "11.5", "People affected by floods each year", "4,100", "Down from 9,800 in 2022", "on_track", 80, 4),
                Sdg("11.6-waste", "11.6", "Waste collected and managed", "84%", "Goal 95%; sensors began July 2026", "on_track", 84.0 / 95 * 100, 5),
                Sdg("11.6-air", "11.6", "Days with unhealthy air (PM2.5)", "96 a year", "Harmattan months are worst; goal under 60", "off_track", 60.0 / 96 * 100, 6),
                Sdg("11.7-green", "11.7", "People within 400 m of green space", "38%", "Goal 60%; few new parks planned", "off_track", 38.0 / 60 * 100, 7));
        }

        await db.SaveChangesAsync(ct);

        AirStationEntity Station(string id, string zone, string name, double lat, double lng, int aqi, double pm25, string flood, string noise, int sensors) =>
            new() { StationId = id, ZoneId = zone, Name = name, Lat = lat, Lng = lng, Aqi = aqi, Pm25 = pm25, TemperatureC = 33, RainOutlook = "Friday", FloodRisk = flood, Noise = noise, SensorCount = sensors, Source = "seed", LastUpdatedUtc = now.AddHours(-1) };
        PlanningScenarioEntity Scenario(string id, string name, string by, string year, string result, string state, string link, int order) =>
            new() { ScenarioId = id, Name = name, MadeBy = by, CreatedById = "seed", Year = year, Result = result, State = state, Link = link, CreatedAtUtc = now.AddDays(-order) };
        ProposalEntity Open(string id, string area, string q, DateTimeOffset closes, int votes, string caveat, string link, int order) =>
            new() { ProposalId = id, Area = area, Question = q, Status = "open", ClosesAtUtc = closes, SeedVotes = votes, Caveat = caveat, Link = link, SortOrder = order };
        ProposalEntity Decided(string id, string area, string q, int? yes, string outcome, int votes, string link, int order) =>
            new() { ProposalId = id, Area = area, Question = q, Status = "decided", YesPct = yes, Outcome = outcome, SeedVotes = votes, Link = link, SortOrder = order };
        SdgIndicatorEntity Sdg(string id, string target, string title, string value, string detail, string status, double pct, int order) =>
            new() { IndicatorId = id, Target = target, Title = title, Value = value, Detail = detail, Status = status, ProgressPct = Math.Round(Math.Min(100, pct), 1), Source = "published", SortOrder = order };
    }

    // --- Air -------------------------------------------------------------------------------------

    public async Task<IReadOnlyList<AirStationDto>> GetAirStationsAsync(CancellationToken ct)
    {
        var stations = await db.AirStations.OrderBy(s => s.Name).ToListAsync(ct);
        foreach (var s in stations)
        {
            await RefreshAsync(s, ct);
        }
        await db.SaveChangesAsync(ct);
        return stations.Select(ToDto).ToList();
    }

    public async Task<AirForecastDto?> GetAirForecastAsync(string station, CancellationToken ct)
    {
        var key = station.Trim().ToUpperInvariant();
        var s = await db.AirStations.FirstOrDefaultAsync(x => x.StationId == key || x.ZoneId == key, ct);
        if (s is null)
        {
            return null;
        }

        var reading = await RefreshAsync(s, ct);
        await db.SaveChangesAsync(ct);

        var now = clock.GetUtcNow();
        var startHour = new DateTimeOffset(now.Year, now.Month, now.Day, now.Hour, 0, 0, TimeSpan.Zero);
        var hours = new List<AirForecastPointDto>();
        for (var i = 0; i < DiurnalFactors.Length; i++)
        {
            var at = startHour.AddHours(i * 3);
            var fromFeed = reading?.Hours.FirstOrDefault(h => h.TimeUtc == at);
            var aqi = fromFeed?.Aqi ?? (int)Math.Round(s.Aqi * DiurnalFactors[i]);
            hours.Add(new AirForecastPointDto(at, HourLabel(at), aqi));
        }

        return new AirForecastDto(ToDto(s), hours, BestTime(hours), new AirConditionsDto(s.TemperatureC, s.RainOutlook, s.FloodRisk, s.Noise));
    }

    public async Task<AirStationDto?> RecordAirReadingAsync(AirReadingRequest reading, ActorContext actor, CancellationToken ct)
    {
        var key = reading.StationId.Trim().ToUpperInvariant();
        var s = await db.AirStations.FirstOrDefaultAsync(x => x.StationId == key, ct);
        if (s is null)
        {
            return null;
        }

        s.Aqi = Math.Clamp(reading.Aqi, 0, 500);
        if (reading.Pm25 is { } pm)
        {
            s.Pm25 = Math.Round(Math.Max(0, pm), 1);
        }
        if (reading.TemperatureC is { } t)
        {
            s.TemperatureC = Math.Round(t, 0);
        }
        s.Source = "sensor";
        s.LastUpdatedUtc = clock.GetUtcNow();
        db.AuditLogs.Add(new AuditLogEntity
        {
            TimestampUtc = s.LastUpdatedUtc,
            ActorId = actor.ActorId,
            ActorRole = actor.ActorRole,
            Action = "AIR_READING",
            TargetId = s.StationId,
            Details = $"AQI {s.Aqi}",
        });
        await db.SaveChangesAsync(ct);
        return ToDto(s);
    }

    /// <summary>Takes the open feed's reading when the stored one is older than 30 minutes. A sensor reading in that time wins.</summary>
    private async Task<AirFeedReading?> RefreshAsync(AirStationEntity s, CancellationToken ct)
    {
        var reading = await feed.GetAsync(s.Lat, s.Lng, ct);
        if (reading is null)
        {
            return null;
        }

        var now = clock.GetUtcNow();
        if (s.Source != "sensor" || now - s.LastUpdatedUtc > StaleAfter)
        {
            s.Aqi = reading.Aqi;
            s.Pm25 = reading.Pm25;
            s.Source = "open-meteo";
            s.LastUpdatedUtc = now;
        }
        if (reading.TemperatureC is { } t)
        {
            s.TemperatureC = t;
        }
        if (reading.RainOutlook is { } rain)
        {
            s.RainOutlook = rain;
        }
        return reading;
    }

    public static (string Level, string Advice) Describe(int aqi, DateTimeOffset now)
    {
        var harmattan = now.Month is 11 or 12 or 1 or 2 or 3;
        return aqi switch
        {
            <= 50 => ("Clean air", "A good time to be outside."),
            <= 100 => (harmattan ? "Dusty, take care" : "Moderate, take care",
                harmattan ? "Harmattan dust is up. If you have asthma, keep windows shut until the evening." : "If you have asthma, limit long walks by busy roads."),
            <= 150 => ("Unhealthy for some", "Children, older people and anyone with asthma should stay indoors where they can."),
            <= 200 => ("Unhealthy", "Everyone should cut time outdoors. Wear a mask if you must go out."),
            _ => ("Very unhealthy", "Stay indoors with windows shut."),
        };
    }

    private AirStationDto ToDto(AirStationEntity s)
    {
        var (level, advice) = Describe(s.Aqi, clock.GetUtcNow());
        return new AirStationDto(s.StationId, s.ZoneId, s.Name, s.Lat, s.Lng, s.Aqi, level, advice, s.Pm25, s.SensorCount, s.Source, s.LastUpdatedUtc);
    }

    public static string HourLabel(DateTimeOffset utc)
    {
        // Accra keeps GMT all year.
        var h = utc.Hour;
        var twelve = h % 12 == 0 ? 12 : h % 12;
        return string.Create(CultureInfo.InvariantCulture, $"{twelve} {(h < 12 ? "am" : "pm")}");
    }

    public static string BestTime(IReadOnlyList<AirForecastPointDto> hours)
    {
        if (hours.Count == 0)
        {
            return "No forecast yet";
        }
        if (hours.All(h => h.Aqi <= 50))
        {
            return "Any time today";
        }
        var firstClean = hours.Skip(1).FirstOrDefault(h => h.Aqi <= 60);
        if (firstClean is not null)
        {
            return $"After {firstClean.Label}";
        }
        return $"Around {hours.MinBy(h => h.Aqi)!.Label}";
    }

    // --- Planning --------------------------------------------------------------------------------

    public async Task<IReadOnlyList<PlanningScenarioDto>> GetScenariosAsync(ActorContext actor, CancellationToken ct)
    {
        var rows = await db.PlanningScenarios.AsNoTracking().ToListAsync(ct);
        return rows.OrderByDescending(s => s.CreatedAtUtc)
            .Select(s => new PlanningScenarioDto(
                s.ScenarioId, s.Name, s.MadeBy, s.CreatedById == actor.ActorId, s.Year, s.Result, s.State,
                string.IsNullOrEmpty(s.Link) ? null : s.Link, s.CreatedAtUtc))
            .ToList();
    }

    public async Task<(PlanningScenarioDto? Scenario, string? Error)> SaveScenarioAsync(CreateScenarioRequest request, ActorContext actor, CancellationToken ct)
    {
        var name = request.Name?.Trim() ?? "";
        var year = request.Year?.Trim() ?? "";
        var result = request.Result?.Trim() ?? "";
        if (name.Length is 0 or > 120)
        {
            return (null, "Name must be 1 to 120 characters.");
        }
        if (!int.TryParse(year, NumberStyles.None, CultureInfo.InvariantCulture, out var y) || y < 2026 || y > 2060)
        {
            return (null, "Year must be between 2026 and 2060.");
        }
        if (result.Length > 200)
        {
            return (null, "Result must be 200 characters or fewer.");
        }

        // Saving the same name and year again replaces the earlier draft.
        var existing = await db.PlanningScenarios.FirstOrDefaultAsync(s => s.CreatedById == actor.ActorId && s.Name == name && s.Year == year, ct);
        var now = clock.GetUtcNow();
        var row = existing ?? new PlanningScenarioEntity
        {
            ScenarioId = $"SCN_{Guid.NewGuid():N}"[..16].ToUpperInvariant(),
            Name = name,
            Year = year,
            CreatedById = actor.ActorId,
            MadeBy = actor.ActorId,
            State = "Draft",
            Link = "/planning",
        };
        row.Result = result;
        row.CreatedAtUtc = now;
        if (existing is null)
        {
            db.PlanningScenarios.Add(row);
        }
        db.AuditLogs.Add(new AuditLogEntity
        {
            TimestampUtc = now,
            ActorId = actor.ActorId,
            ActorRole = actor.ActorRole,
            Action = "SCENARIO_SAVED",
            TargetId = row.ScenarioId,
            Details = $"{name} ({year})",
        });
        await db.SaveChangesAsync(ct);
        return (new PlanningScenarioDto(row.ScenarioId, row.Name, row.MadeBy, true, row.Year, row.Result, row.State, row.Link, row.CreatedAtUtc), null);
    }

    // --- Proposals and votes ---------------------------------------------------------------------

    public async Task<IReadOnlyList<ProposalDto>> GetProposalsAsync(string? status, ActorContext actor, CancellationToken ct)
    {
        var query = db.Proposals.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(status))
        {
            var s = status.Trim().ToLowerInvariant();
            query = query.Where(p => p.Status == s);
        }
        var proposals = await query.OrderBy(p => p.SortOrder).ToListAsync(ct);
        var ids = proposals.Select(p => p.ProposalId).ToList();
        var votes = await db.ProposalVotes.AsNoTracking().Where(v => ids.Contains(v.ProposalId)).ToListAsync(ct);
        return proposals.Select(p => ToDto(p, votes.Where(v => v.ProposalId == p.ProposalId).ToList(), actor)).ToList();
    }

    public async Task<ProposalDto?> GetProposalAsync(string proposalId, ActorContext actor, CancellationToken ct)
    {
        var p = await db.Proposals.AsNoTracking().FirstOrDefaultAsync(x => x.ProposalId == proposalId, ct);
        if (p is null)
        {
            return null;
        }
        var votes = await db.ProposalVotes.AsNoTracking().Where(v => v.ProposalId == proposalId).ToListAsync(ct);
        return ToDto(p, votes, actor);
    }

    public async Task<(ProposalDto? Proposal, string? Error, bool NotFound)> CastVoteAsync(
        string proposalId, CastVoteRequest request, ActorContext actor, CancellationToken ct)
    {
        var p = await db.Proposals.FirstOrDefaultAsync(x => x.ProposalId == proposalId, ct);
        if (p is null)
        {
            return (null, null, true);
        }
        var choice = request.Choice?.Trim().ToLowerInvariant() ?? "";
        if (!VoteChoices.Contains(choice))
        {
            return (null, "Choice must be yes, no or not_sure.", false);
        }
        var now = clock.GetUtcNow();
        if (p.Status != "open" || (p.ClosesAtUtc is { } closes && now > closes))
        {
            return (null, "Voting on this proposal has closed.", false);
        }

        // One vote per voter; voting again changes it while the proposal is open.
        var vote = await db.ProposalVotes.FirstOrDefaultAsync(v => v.ProposalId == proposalId && v.VoterId == actor.ActorId, ct);
        if (vote is null)
        {
            db.ProposalVotes.Add(new ProposalVoteEntity { ProposalId = proposalId, VoterId = actor.ActorId, Choice = choice, CastAtUtc = now });
        }
        else
        {
            vote.Choice = choice;
            vote.CastAtUtc = now;
        }
        await db.SaveChangesAsync(ct);
        return (await GetProposalAsync(proposalId, actor, ct), null, false);
    }

    private static ProposalDto ToDto(ProposalEntity p, IReadOnlyList<ProposalVoteEntity> votes, ActorContext actor)
    {
        var mine = votes.FirstOrDefault(v => v.VoterId == actor.ActorId)?.Choice;
        // Results stay hidden while a vote is open so early counts don't sway later voters.
        return new ProposalDto(p.ProposalId, p.Area, p.Question, p.Status, p.ClosesAtUtc, p.SeedVotes + votes.Count,
            p.Caveat, p.Outcome, p.Status == "decided" ? p.YesPct : null, mine, p.Link);
    }

    // --- SDG 11 ----------------------------------------------------------------------------------

    public async Task<Sdg11ReportDto> GetSdg11Async(CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var rows = await db.SdgIndicators.AsNoTracking().OrderBy(i => i.SortOrder).ToListAsync(ct);
        var monthStart = new DateTimeOffset(now.Year, now.Month, 1, 0, 0, 0, TimeSpan.Zero);
        var votesThisMonth = (await db.ProposalVotes.AsNoTracking().Select(v => v.CastAtUtc).ToListAsync(ct)).Count(t => t >= monthStart);
        var stations = await db.AirStations.AsNoTracking().ToListAsync(ct);

        var indicators = rows.Select(r => r.IndicatorId switch
        {
            // The published monthly figure plus votes cast through this platform this month.
            "11.3-participation" when votesThisMonth > 0 => Dto(r) with
            {
                Value = (int.Parse(r.Value, NumberStyles.AllowThousands, CultureInfo.InvariantCulture) + votesThisMonth).ToString("N0", CultureInfo.InvariantCulture),
                Detail = $"{r.Detail}; {votesThisMonth} cast on this platform",
                Source = "live",
            },
            _ => Dto(r),
        }).ToList();

        if (stations.Count > 0)
        {
            var avg = (int)Math.Round(stations.Average(s => s.Aqi));
            var worst = stations.MaxBy(s => s.Aqi)!;
            indicators.Add(new SdgIndicatorDto("11.6-air-now", "11.6", "Air quality index now, city average", avg.ToString(CultureInfo.InvariantCulture),
                $"Worst at {worst.Name} ({worst.Aqi}); goal under 50", avg <= 50 ? "on_track" : avg <= 100 ? "behind" : "off_track",
                Math.Round(Math.Min(100, 50.0 / Math.Max(1, avg) * 100), 1), "live"));
        }

        return new Sdg11ReportDto(now, indicators);

        static SdgIndicatorDto Dto(SdgIndicatorEntity r) =>
            new(r.IndicatorId, r.Target, r.Title, r.Value, r.Detail, r.Status, r.ProgressPct, r.Source);
    }
}
