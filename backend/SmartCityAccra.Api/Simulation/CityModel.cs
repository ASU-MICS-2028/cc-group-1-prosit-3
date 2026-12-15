#nullable enable

namespace SmartCityAccra.Api.Simulation;

/// <summary>
/// A small model of Accra that moves forward in steps of simulated minutes: traffic on the eight
/// corridors, bin fill, feeder load, drain levels, air and one waste truck. Events (a rainstorm, a jam
/// at Circle, a fault on the Makola feeder, harmattan dust) push the numbers, and incidents open and
/// close when a reading crosses a line. It holds no I/O, so tests can step it directly.
/// </summary>
public sealed class CityModel
{
    public const string TruckPlate = "GR 4821-23";

    private readonly Random _rng;
    private readonly List<ActiveEvent> _events = [];
    private readonly List<SimIncident> _incidents = [];
    private readonly List<SimFeedItem> _feed = [];
    private int _incidentSeq;
    private int _feedSeq;
    private readonly DateTimeOffset _startedAt;

    public CityModel(int seed, DateTimeOffset start)
    {
        _rng = new Random(seed);
        Now = start;
        _startedAt = start;
        (Phase, PhaseNote) = PhaseAt(start.TimeOfDay.TotalHours);
        Zones = SimCatalog.Zones.Select(z => new ZoneState(z)).ToList();
        Drains = SimCatalog.Drains.Select(d => new DrainState(d)).ToList();
        Truck = new TruckState { ZoneId = "AIRPORT", Lat = ZoneById("AIRPORT").Def.Lat, Lng = ZoneById("AIRPORT").Def.Lng };
    }

    public DateTimeOffset Now { get; private set; }
    public double RainMmPerHr { get; private set; }
    public List<ZoneState> Zones { get; }
    public List<DrainState> Drains { get; }
    public TruckState Truck { get; }
    public IReadOnlyList<SimIncident> Incidents => _incidents;
    public IReadOnlyList<SimFeedItem> Feed => _feed;
    public IEnumerable<ActiveEvent> ActiveEvents => _events.Where(e => !e.Ended);

    /// <summary>
    /// When on, the city decides for itself when problems happen (see <see cref="Direct"/>): jams at
    /// rush hour, afternoon rain, evening feeder faults, harmattan mornings. Off for the fixed scenarios.
    /// </summary>
    public bool Autonomous { get; set; }

    /// <summary>The part of the day the city is in, such as "Morning rush". Shown on the simulator page.</summary>
    public string Phase { get; private set; } = "";

    public string PhaseNote { get; private set; } = "";

    /// <summary>True while any event is running: the city is in an abnormal period.</summary>
    public bool Abnormal => _events.Any(e => !e.Ended);

    /// <summary>Why the city started its last event on its own, for the page's "what's happening" line.</summary>
    public string? LastDecision { get; private set; }

    /// <summary>Bins the truck emptied since the caller last asked; the worker sends them to the API.</summary>
    public List<string> CollectedBins { get; } = [];

    /// <summary>Incidents that reached "act" since the caller last asked; the worker may text the area.</summary>
    public List<SimIncident> NewlyUrgent { get; } = [];

    public ZoneState ZoneById(string id) => Zones.First(z => z.Def.Id == id);

    /// <summary>Sim minutes a drain crew takes to reach a drain once staff send it.</summary>
    public const double CrewTravelMinutes = 15;

    /// <summary>Sim minutes a crew spends clearing grates; the drain empties about three times as fast meanwhile.</summary>
    public const double CrewClearingMinutes = 90;

    /// <summary>Staff sent a crew to clear a drain's grates. False when there is no such drain or a crew is already there.</summary>
    public bool SendDrainCrew(string drainId, string team)
    {
        var d = Drains.FirstOrDefault(x => x.Def.Id.Equals(drainId, StringComparison.OrdinalIgnoreCase));
        if (d is null || d.CrewArrivesAt is not null || d.CrewUntil is not null)
        {
            return false;
        }
        d.CrewTeam = team;
        d.CrewArrivesAt = Now.AddMinutes(CrewTravelMinutes);
        Say("flood", "neutral", $"{team} is on the way to clear {d.Def.Name} drain.");
        return true;
    }

    public void Say(string kind, string tone, string text) =>
        _feed.Insert(0, new SimFeedItem(++_feedSeq, Now, kind, tone, text));

    public bool Trigger(string eventId) => Trigger(eventId, null);

    private bool Trigger(string eventId, double? durationMin)
    {
        var def = SimCatalog.Events.FirstOrDefault(e => e.Id == eventId);
        if (def is null)
        {
            return false;
        }
        var running = _events.FirstOrDefault(e => e.Def.Id == eventId && !e.Ended);
        if (running is not null)
        {
            running.StartedAt = Now; // starting it again restarts the clock on it
        }
        else
        {
            _events.Add(new ActiveEvent(def, Now) { DurationMin = durationMin ?? def.DurationMin });
        }
        Say(def.Kind, "watch", def.StartText);
        return true;
    }

    /// <summary>Moves the city forward by <paramref name="minutes"/> simulated minutes.</summary>
    public void Step(double minutes)
    {
        Now = Now.AddMinutes(minutes);
        var hour = Now.TimeOfDay.TotalHours;

        foreach (var e in _events.Where(e => !e.Ended))
        {
            if ((Now - e.StartedAt).TotalMinutes >= e.DurationMin)
            {
                e.Ended = true;
                e.EndedAt = Now;
                Say(e.Def.Kind, "good", e.Def.EndText);
            }
        }

        StepPhase(hour);
        if (Autonomous)
        {
            Direct(minutes, hour);
        }

        StepRain();
        StepDrains(minutes);
        StepTraffic(hour);
        StepBins(minutes, hour);
        StepPower(hour);
        StepAir();
        StepTruck(minutes);
        StepIncidents();

        if (_feed.Count > 120)
        {
            _feed.RemoveRange(120, _feed.Count - 120);
        }
        _incidents.RemoveAll(i => i.ResolvedAt is { } r && (Now - r).TotalHours > 6);
    }

    private double Intensity(string eventId)
    {
        var e = _events.FirstOrDefault(x => x.Def.Id == eventId && !x.Ended);
        if (e is null)
        {
            return 0;
        }
        // Ramp up over the first quarter, hold, then ease off over the last quarter.
        var t = (Now - e.StartedAt).TotalMinutes / e.DurationMin;
        return t < 0.25 ? t / 0.25 : t > 0.75 ? Math.Max(0, (1 - t) / 0.25) : 1;
    }

    // ---- The city's own schedule ---------------------------------------------------------------

    /// <summary>The parts of an Accra day, by hour.</summary>
    public static (string Phase, string Note) PhaseAt(double hour) => hour switch
    {
        < 5 => ("Night", "Quiet roads, low power use"),
        < 6.5 => ("Early morning", "Trotros start running, bins are fullest"),
        < 9.5 => ("Morning rush", "Roads into the centre fill up"),
        < 16 => ("Daytime", "Markets busy, bins filling"),
        < 19.5 => ("Evening rush", "Roads out of the centre fill up"),
        < 22.5 => ("Evening power peak", "Homes switch on, feeders work hardest"),
        _ => ("Night", "Quiet roads, low power use"),
    };

    private void StepPhase(double hour)
    {
        var (phase, note) = PhaseAt(hour);
        if (phase != Phase)
        {
            var first = Phase.Length == 0;
            Phase = phase;
            PhaseNote = note;
            if (!first && Autonomous)
            {
                Say("system", "neutral", $"{phase}. {note}.");
            }
        }
    }

    /// <summary>
    /// How likely each event is to start, per simulated hour, at this hour and month. The shapes follow
    /// Accra: breakdowns pile up at the two rush hours, rain comes as afternoon storms (most in April to
    /// June and September to October), feeders fail under the evening peak, harmattan dust blows on
    /// mornings from November to March.
    /// </summary>
    public static double Hazard(string eventId, double hour, int month)
    {
        static double Bell(double h, double centre, double width) => Math.Exp(-Math.Pow(h - centre, 2) / width);
        return eventId switch
        {
            "circle_jam" => 0.04 + (0.35 * Bell(hour, 7.5, 1.6)) + (0.4 * Bell(hour, 17.6, 2.0)),
            // Out of season it still rains now and then, so the floor keeps storms possible in December.
            "rainstorm" => 0.005 + (0.3 * Math.Max(0.35, RainSeason[month - 1]) * Bell(hour, 16, 9)),
            "makola_fault" => 0.012 + (0.12 * Bell(hour, 19.5, 3)),
            "harmattan" => 0.25 * HarmattanSeason[month - 1] * Bell(hour, 7, 5),
            _ => 0,
        };
    }

    private static readonly double[] RainSeason = [0.15, 0.25, 0.5, 0.8, 1, 1, 0.5, 0.3, 0.6, 0.7, 0.4, 0.15];
    private static readonly double[] HarmattanSeason = [1, 0.7, 0.2, 0, 0, 0, 0, 0, 0, 0, 0.3, 1];

    /// <summary>Hours of daytime calm after which the city makes problems a little more likely, so a demo never stalls.</summary>
    public const double QuietHoursBeforeNudge = 3;

    private DateTimeOffset _lastEventAt = DateTimeOffset.MinValue;

    /// <summary>
    /// Lets the city start events on its own. Each event has an hourly chance (<see cref="Hazard"/>),
    /// turned into a chance for this step. Sensible limits: no more than two at once, the same event
    /// not again within three hours of it ending, and at least 40 minutes between new events.
    /// </summary>
    private void Direct(double minutes, double hour)
    {
        if (_events.Count(e => !e.Ended) >= 2 || (Now - _lastEventAt).TotalMinutes < 40)
        {
            return;
        }
        var lastAny = _events.Count == 0 ? (DateTimeOffset?)null : _events.Max(e => e.EndedAt ?? Now);
        var quietHours = lastAny is { } l ? (Now - l).TotalHours : (Now - _startedAt).TotalHours;
        var nudge = hour is > 6 and < 22 && quietHours >= QuietHoursBeforeNudge ? 3.0 : 1.0;

        foreach (var def in SimCatalog.Events.OrderBy(_ => _rng.Next()))
        {
            if (_events.Any(e => e.Def.Id == def.Id && (!e.Ended || (e.EndedAt is { } end && (Now - end).TotalHours < 3))))
            {
                continue;
            }
            var perHour = Hazard(def.Id, hour, Now.Month) * nudge;
            var chance = 1 - Math.Exp(-perHour * minutes / 60);
            if (_rng.NextDouble() < chance)
            {
                LastDecision = $"{def.Name} started on its own during the {Phase.ToLowerInvariant()}.";
                // Real events are never the same length twice.
                Trigger(def.Id, Math.Round(def.DurationMin * (0.7 + (0.6 * _rng.NextDouble()))));
                _lastEventAt = Now;
                return;
            }
        }
    }

    private double Noise(double scale) => (_rng.NextDouble() - 0.5) * 2 * scale;

    private void StepRain()
    {
        RainMmPerHr = Math.Round(Math.Max(0, (38 * Intensity("rainstorm")) + Noise(1.5)), 1);
        if (Intensity("rainstorm") == 0)
        {
            RainMmPerHr = 0;
        }
    }

    private void StepDrains(double minutes)
    {
        foreach (var d in Drains)
        {
            var inflow = RainMmPerHr * d.Def.RainGain; // % per hour
            if (d.CrewArrivesAt is { } arrives && Now >= arrives)
            {
                d.CrewArrivesAt = null;
                d.CrewUntil = Now.AddMinutes(CrewClearingMinutes);
                Say("flood", "good", $"{d.CrewTeam ?? "The drain crew"} reached {d.Def.Name} and is clearing the grates.");
            }
            else if (d.CrewUntil is { } until && Now >= until)
            {
                d.CrewUntil = null;
                Say("flood", "neutral", $"{d.CrewTeam ?? "The drain crew"} finished at {d.Def.Name}.");
                d.CrewTeam = null;
            }
            var outflow = (d.LevelPct - d.Def.BaseLevel) * 1.2; // drains back toward its dry-day level, about an hour to settle
            if (d.CrewUntil is not null)
            {
                outflow *= 3; // cleared grates let the water out about three times as fast
            }
            d.LevelPct = Math.Clamp(d.LevelPct + ((inflow - outflow) * minutes / 60) + Noise(0.3), 5, 125);
            d.PeakPct = Math.Max(d.PeakPct, d.LevelPct);
        }
    }

    private static double Rush(double hour) =>
        (0.75 * Math.Exp(-Math.Pow(hour - 7.5, 2) / 1.6)) + (0.85 * Math.Exp(-Math.Pow(hour - 17.6, 2) / 2.0)) - (hour is < 5 or > 22 ? 0.55 : 0);

    private void StepTraffic(double hour)
    {
        var jam = Intensity("circle_jam");
        var rain = RainMmPerHr / 38;
        foreach (var z in Zones)
        {
            var target = z.Def.BaseVehicles * (1 + Rush(hour));
            if (z.Def.Id == "CIRCLE") target *= 1 + (0.9 * jam);
            if (z.Def.Id is "MAKOLA" or "AIRPORT") target *= 1 + (0.35 * jam);
            if (z.Def.Central) target *= 1 + (0.25 * rain);
            if (Drains.Any(d => d.Def.ZoneId == z.Def.Id && d.LevelPct >= 100)) target *= 1.35; // a flooded road
            z.Vehicles = Math.Clamp(z.Vehicles + ((target - z.Vehicles) * 0.35) + Noise(3), 4, 140);
            z.SpeedKmh = Math.Clamp(60.0 * (1.0 - (0.85 * (z.Vehicles / 140.0))), 5, 60) * (1 - (0.25 * rain));
        }
    }

    private void StepBins(double minutes, double hour)
    {
        var busy = hour is > 8 and < 19 ? 1.4 : 0.5;
        foreach (var z in Zones)
        {
            z.BinFillPct = Math.Clamp(z.BinFillPct + (z.Def.BinFillPerHr * busy * minutes / 60) + Noise(0.2), 0, 100);
        }
    }

    private void StepPower(double hour)
    {
        var evening = 0.85 + (0.45 * Math.Exp(-Math.Pow(hour - 19.5, 2) / 3.0)) + (0.15 * Math.Exp(-Math.Pow(hour - 13, 2) / 4.0));
        var fault = Intensity("makola_fault");
        foreach (var z in Zones)
        {
            z.TrueKw = Math.Max(1, (z.Def.BaseKw * evening) + Noise(0.4));
            z.VoltageV = 230 - (0.85 * z.TrueKw) + Noise(0.3);
            // A tapped line or a failing meter: the meter reads far less than the line is carrying.
            z.MeterKw = z.Def.Id == "MAKOLA" && fault > 0 ? z.TrueKw * (1 - (0.5 * fault)) : z.TrueKw + Noise(0.2);
            if (z.Def.Id == "MAKOLA" && fault > 0.6)
            {
                z.VoltageV -= 12 * fault; // the voltage sags as well
            }
        }
    }

    private void StepAir()
    {
        var dust = Intensity("harmattan");
        var washout = Math.Min(0.6, RainMmPerHr / 50);
        foreach (var z in Zones)
        {
            var target = (z.Def.BasePm25 + (0.12 * z.Vehicles) + (85 * dust)) * (1 - washout);
            z.Pm25 = Math.Max(4, z.Pm25 + ((target - z.Pm25) * 0.3) + Noise(0.8));
            z.Aqi = AqiFromPm25(z.Pm25);
        }
    }

    /// <summary>US EPA PM2.5 breakpoints (2024), which the city's air screens also use.</summary>
    public static int AqiFromPm25(double pm)
    {
        (double cLo, double cHi, int iLo, int iHi)[] bp =
        [
            (0, 9.0, 0, 50), (9.1, 35.4, 51, 100), (35.5, 55.4, 101, 150),
            (55.5, 125.4, 151, 200), (125.5, 225.4, 201, 300), (225.5, 500, 301, 500),
        ];
        var c = Math.Round(Math.Clamp(pm, 0, 500), 1);
        foreach (var (cLo, cHi, iLo, iHi) in bp)
        {
            if (c <= cHi)
            {
                return (int)Math.Round(((iHi - iLo) / (cHi - cLo) * (c - cLo)) + iLo);
            }
        }
        return 500;
    }

    private void StepTruck(double minutes)
    {
        if (Truck.TargetZoneId is null)
        {
            var next = Zones.Where(z => z.BinFillPct >= 85).OrderByDescending(z => z.BinFillPct).FirstOrDefault();
            if (next is null)
            {
                return;
            }
            Truck.TargetZoneId = next.Def.Id;
            Say("waste", "neutral", $"Truck {TruckPlate} is heading to the bin at {next.Def.Name} ({next.BinFillPct:F0}% full).");
        }

        var target = ZoneById(Truck.TargetZoneId);
        var km = DistanceKm(Truck.Lat, Truck.Lng, target.Def.Lat, target.Def.Lng);
        var speed = Math.Max(8, ZoneById(Truck.ZoneId).SpeedKmh * 0.8);
        var step = speed * minutes / 60;
        if (km <= step)
        {
            Truck.Lat = target.Def.Lat;
            Truck.Lng = target.Def.Lng;
            Truck.ZoneId = target.Def.Id;
            Truck.TargetZoneId = null;
            Truck.BinsToday++;
            var before = target.BinFillPct;
            target.BinFillPct = 5;
            CollectedBins.Add(target.Def.BinId);
            Say("waste", "good", $"Truck {TruckPlate} emptied the bin at {target.Def.Name} ({before:F0}% full).");
        }
        else
        {
            var f = step / km;
            Truck.Lat += (target.Def.Lat - Truck.Lat) * f;
            Truck.Lng += (target.Def.Lng - Truck.Lng) * f;
        }
    }

    public static double DistanceKm(double lat1, double lng1, double lat2, double lng2)
    {
        var dLat = (lat2 - lat1) * 111.0;
        var dLng = (lng2 - lng1) * 111.0 * Math.Cos(lat1 * Math.PI / 180);
        return Math.Sqrt((dLat * dLat) + (dLng * dLng));
    }

    private void StepIncidents()
    {
        foreach (var d in Drains)
        {
            var zone = ZoneById(d.Def.ZoneId);
            Track($"flood:{d.Def.Id}", "flood", zone,
                d.LevelPct >= 100 ? "act" : d.LevelPct >= 90 ? "act" : d.LevelPct >= 80 ? "watch" : d.LevelPct < 75 ? null : Keep($"flood:{d.Def.Id}"),
                d.LevelPct >= 100 ? $"{d.Def.Name} drain is overflowing" : $"{d.Def.Name} drain is {d.LevelPct:F0}% full",
                d.LevelPct >= 100 ? $"Water is on the road near {zone.Def.Name}. Keep cars off low roads." : $"Rain is {RainMmPerHr:F0} mm an hour. It overflows at 100%.",
                $"{d.Def.Name} drain is back to {d.LevelPct:F0}%.",
                d.LevelPct >= 100 ? $"Water is on the road near {zone.Def.Name}. Avoid low roads." : $"Heavy rain. Avoid low roads near {zone.Def.Name} if it keeps rising.");
        }
        foreach (var z in Zones)
        {
            Track($"traffic:{z.Def.Id}", "traffic", z,
                z.SpeedKmh < 10 ? "act" : z.SpeedKmh < 14 ? "watch" : z.SpeedKmh > 17 ? null : Keep($"traffic:{z.Def.Id}"),
                $"{z.Def.Corridor} is down to {z.SpeedKmh:F0} km/h",
                "The signals there now give the busy road longer greens.",
                $"{z.Def.Corridor} is moving again at {z.SpeedKmh:F0} km/h.",
                "Expect delays there. Leave early or take another road.");

            var gap = (z.TrueKw - z.MeterKw) / Math.Max(z.TrueKw, 1);
            Track($"power:{z.Def.Id}", "power", z,
                gap > 0.3 ? "act" : gap > 0.2 ? "watch" : gap < 0.1 ? null : Keep($"power:{z.Def.Id}"),
                $"{z.Def.Name} feeder meter reads {gap * 100:F0}% below the line load",
                "Possible illegal tap or a failing meter. Send a crew to check.",
                $"{z.Def.Name} feeder readings match again.",
                "Power crews are checking the line. Short cuts are possible.");

            Track($"air:{z.Def.Id}", "air", z,
                z.Aqi > 200 ? "act" : z.Aqi > 150 ? "watch" : z.Aqi < 140 ? null : Keep($"air:{z.Def.Id}"),
                $"Air in {z.Def.Name} is unhealthy (index {z.Aqi})",
                "People with asthma should stay indoors and keep windows shut.",
                $"Air in {z.Def.Name} is back to index {z.Aqi}.",
                "People with asthma should stay indoors and keep windows shut.");

            Track($"bin:{z.Def.Id}", "bin", z,
                z.BinFillPct >= 95 ? "act" : z.BinFillPct >= 90 ? "watch" : z.BinFillPct < 50 ? null : Keep($"bin:{z.Def.Id}"),
                $"Bin at {z.Def.Name} is {z.BinFillPct:F0}% full",
                Truck.TargetZoneId == z.Def.Id ? $"Truck {TruckPlate} is on its way." : "Waiting for the next truck.",
                $"Bin at {z.Def.Name} was emptied.",
                "A truck is coming to empty it.");
        }
    }

    private string? Keep(string key) => _incidents.FirstOrDefault(i => i.Key == key && i.ResolvedAt is null)?.Severity;

    // detail is written for staff (what to do about it); residentDetail is what residents read instead.
    private void Track(string key, string kind, ZoneState zone, string? severity, string title, string detail, string resolvedText, string residentDetail)
    {
        var open = _incidents.FirstOrDefault(i => i.Key == key && i.ResolvedAt is null);
        if (severity is null)
        {
            if (open is not null)
            {
                open.ResolvedAt = Now;
                Say(kind, "good", resolvedText);
            }
            return;
        }
        if (open is null)
        {
            open = new SimIncident { Id = $"SIM-{++_incidentSeq:D4}", Key = key, Kind = kind, ZoneId = zone.Def.Id, AreaName = zone.Def.Name, StartedAt = Now, Lat = zone.Def.Lat, Lng = zone.Def.Lng };
            if (kind == "flood")
            {
                var drain = Drains.First(d => key.EndsWith(d.Def.Id, StringComparison.Ordinal));
                open.Lat = drain.Def.Lat;
                open.Lng = drain.Def.Lng;
            }
            _incidents.Add(open);
            Say(kind, severity, title + ".");
        }
        else if (open.Severity != "act" && severity == "act")
        {
            Say(kind, "act", title + ".");
        }
        if (severity == "act" && !open.WentUrgent)
        {
            open.WentUrgent = true;
            NewlyUrgent.Add(open);
        }
        open.Severity = severity;
        open.Title = title;
        open.Detail = detail;
        open.ResidentDetail = residentDetail;
    }
}

public sealed record ZoneDef(string Id, string Name, string Corridor, double Lat, double Lng, bool Central, double BaseVehicles, double BinFillPerHr, double BaseKw, double BasePm25)
{
    public string BinId => $"BIN_{Id}_001";
    public string StationId => $"AQ_{Id}";
}

public sealed record DrainDef(string Id, string Name, string ZoneId, double Lat, double Lng, double BaseLevel, double RainGain);

public sealed record EventDef(string Id, string Kind, string Name, string Sub, double DurationMin, string StartText, string EndText);

public sealed record ScenarioDef(string Id, string Name, string Sub, string? EventId, int StartHour);

public static class SimCatalog
{
    public static readonly IReadOnlyList<ZoneDef> Zones =
    [
        new("CIRCLE", "Circle", "Kwame Nkrumah Circle", 5.5698, -0.2165, true, 70, 3.2, 15, 22),
        new("MAKOLA", "Makola", "Makola Central Corridor", 5.5476, -0.2072, true, 60, 4.0, 14, 21),
        new("OSU", "Osu", "Osu Oxford Street", 5.5560, -0.1816, true, 40, 2.6, 14, 14),
        new("AIRPORT", "Airport", "Tetteh Quarshie Interchange", 5.6052, -0.1718, false, 50, 1.6, 13, 12),
        new("EAST_LEGON", "East Legon", "East Legon Pilot Corridor", 5.6358, -0.1614, false, 26, 1.4, 12, 14),
        new("MADINA", "Madina", "Madina Zongo Junction", 5.6798, -0.1669, false, 52, 2.8, 13, 18),
        new("SPINTEX", "Spintex", "Spintex Road", 5.6327, -0.1012, false, 42, 1.8, 18, 13),
        new("TEMA", "Tema", "Tema Motorway", 5.6698, -0.0166, false, 34, 2.2, 21, 16),
    ];

    public static readonly IReadOnlyList<DrainDef> Drains =
    [
        new("ODAWNA", "Odawna", "CIRCLE", 5.5760, -0.2120, 38, 2.4),
        new("KORLE", "Korle Lagoon outfall", "MAKOLA", 5.5340, -0.2250, 34, 1.7),
        new("KANESHIE", "Kaneshie First Light", "CIRCLE", 5.5640, -0.2350, 30, 1.45),
        new("NIMA", "Nima, Kawukudi culvert", "AIRPORT", 5.5850, -0.1960, 28, 1.3),
    ];

    public static readonly IReadOnlyList<EventDef> Events =
    [
        new("rainstorm", "flood", "Rainstorm", "Heavy rain over central Accra for two hours", 120,
            "Heavy rain is starting over central Accra.", "The rain has stopped."),
        new("circle_jam", "traffic", "Jam at Circle", "A broken-down trotro blocks Circle for an hour", 75,
            "A broken-down trotro is blocking a lane at Circle.", "The broken-down trotro at Circle was towed away."),
        new("makola_fault", "power", "Makola feeder fault", "The Makola feeder meter reads far below its load", 90,
            "The Makola feeder meter started reading far below the line load.", "The Makola feeder meter was fixed."),
        new("harmattan", "air", "Harmattan dust", "Dry dusty wind across the city for three hours", 180,
            "Harmattan dust is blowing in from the north.", "The harmattan dust has settled."),
    ];

    public static readonly IReadOnlyList<ScenarioDef> Scenarios =
    [
        new("auto", "City runs itself", "Day and night pass on their own. Jams, rain, faults and dust come when they would", null, 5),
        new("normal", "Normal day", "Morning rush, market day bins, evening power peak", null, 6),
        new("rainstorm", "Rainstorm at Odawna", "Afternoon rain fills the drains around Circle", "rainstorm", 14),
        new("circle_jam", "Jam at Circle", "A breakdown at rush hour spills into Makola", "circle_jam", 7),
        new("makola_fault", "Makola feeder fault", "The meter reads far below the line, likely a tap", "makola_fault", 18),
        new("harmattan", "Harmattan morning", "Dust pushes the air index into unhealthy", "harmattan", 6),
    ];
}

public sealed class ZoneState(ZoneDef def)
{
    public ZoneDef Def { get; } = def;
    public double Vehicles { get; set; } = def.BaseVehicles;
    public double SpeedKmh { get; set; } = 60.0 * (1.0 - (0.85 * (def.BaseVehicles / 140.0)));
    public double BinFillPct { get; set; } = def.Id switch { "MAKOLA" => 78, "CIRCLE" => 70, "TEMA" => 64, "MADINA" => 60, _ => 35 };
    public double TrueKw { get; set; } = def.BaseKw;
    public double MeterKw { get; set; } = def.BaseKw;
    public double VoltageV { get; set; } = 230 - (0.85 * def.BaseKw);
    public double Pm25 { get; set; } = def.BasePm25 + 6;
    public int Aqi { get; set; } = CityModel.AqiFromPm25(def.BasePm25 + 6);
}

public sealed class DrainState(DrainDef def)
{
    public DrainDef Def { get; } = def;
    public double LevelPct { get; set; } = def.BaseLevel;
    public double PeakPct { get; set; } = def.BaseLevel;
    public string? CrewTeam { get; set; }
    public DateTimeOffset? CrewArrivesAt { get; set; }
    public DateTimeOffset? CrewUntil { get; set; }

    /// <summary>on_the_way, clearing, or null when no crew is at this drain.</summary>
    public string? Crew => CrewArrivesAt is not null ? "on_the_way" : CrewUntil is not null ? "clearing" : null;
}

public sealed class TruckState
{
    public required string ZoneId { get; set; }
    public string? TargetZoneId { get; set; }
    public double Lat { get; set; }
    public double Lng { get; set; }
    public int BinsToday { get; set; }
}

public sealed class ActiveEvent(EventDef def, DateTimeOffset startedAt)
{
    public EventDef Def { get; } = def;
    public DateTimeOffset StartedAt { get; set; } = startedAt;
    public double DurationMin { get; init; } = def.DurationMin;
    public bool Ended { get; set; }
    public DateTimeOffset? EndedAt { get; set; }
}

public sealed class SimIncident
{
    public required string Id { get; init; }
    public required string Key { get; init; }
    public required string Kind { get; init; }
    public required string ZoneId { get; init; }
    public required string AreaName { get; init; }
    public DateTimeOffset StartedAt { get; init; }
    public DateTimeOffset? ResolvedAt { get; set; }
    public string Severity { get; set; } = "watch";
    public string Title { get; set; } = "";
    public string Detail { get; set; } = "";
    public string ResidentDetail { get; set; } = "";
    public double Lat { get; set; }
    public double Lng { get; set; }
    public bool WentUrgent { get; set; }
    public bool Texted { get; set; }
}

public sealed record SimFeedItem(int Seq, DateTimeOffset At, string Kind, string Tone, string Text);
