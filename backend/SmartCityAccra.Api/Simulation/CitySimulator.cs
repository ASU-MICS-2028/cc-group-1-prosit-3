#nullable enable

namespace SmartCityAccra.Api.Simulation;

public sealed record SimulatorStartRequest(string? Scenario, string? Speed, bool? SendTexts);

public sealed record SimulatorEventRequest(string? Event);

public sealed record SimZoneDto(
    string Id, string Name, string Corridor, double Lat, double Lng,
    double Vehicles, double SpeedKmh, double BinFillPct, double LoadKw, double MeterKw, double VoltageV, double Pm25, int Aqi, string State);

public sealed record SimDrainDto(string Id, string Name, string ZoneId, double Lat, double Lng, double LevelPct, double PeakPct, string State);

public sealed record SimTruckDto(string Plate, string ZoneId, string? HeadingTo, double Lat, double Lng, int BinsToday);

public sealed record SimIncidentDto(
    string Id, string Kind, string ZoneId, string AreaName, string Severity, string Title, string Detail,
    double Lat, double Lng, DateTimeOffset StartedAt, DateTimeOffset? ResolvedAt, bool Texted);

public sealed record SimFeedDto(int Seq, DateTimeOffset At, string Kind, string Tone, string Text);

public sealed record SimOptionDto(string Id, string Name, string Sub, bool Active);

public sealed record SimulatorStateDto(
    bool Running,
    string Scenario,
    string Speed,
    bool SendTexts,
    DateTimeOffset SimTime,
    DateTimeOffset? StartedAtUtc,
    DateTimeOffset? StopsAtUtc,
    int Ticks,
    double RainMmPerHr,
    IReadOnlyList<SimZoneDto> Zones,
    IReadOnlyList<SimDrainDto> Drains,
    SimTruckDto Truck,
    IReadOnlyList<SimIncidentDto> Incidents,
    IReadOnlyList<SimFeedDto> Feed,
    IReadOnlyList<SimOptionDto> Scenarios,
    IReadOnlyList<SimOptionDto> Events);

/// <summary>What residents' screens read: open incidents and drain levels, nothing staff-only.</summary>
public sealed record CityLiveDto(
    bool Simulated,
    DateTimeOffset SimTime,
    double RainMmPerHr,
    IReadOnlyList<SimDrainDto> Drains,
    IReadOnlyList<SimIncidentDto> Incidents);

/// <summary>Work the background worker does after a step, outside the lock: API writes and texts.</summary>
public sealed record SimStepOutput(
    IReadOnlyList<ZoneState> Zones,
    IReadOnlyList<string> CollectedBins,
    IReadOnlyList<SimIncident> UrgentToText,
    bool PushTelemetry,
    bool PushAir);

/// <summary>
/// Holds the one running city for this API instance. Staff start and stop it from the City simulator
/// page; while it is stopped nothing runs, so it costs nothing. It stops itself after
/// <see cref="MaxRunMinutes"/> so a demo left open does not keep writing to the database.
/// </summary>
public sealed class CitySimulator(TimeProvider clock, IConfiguration config)
{
    public static readonly IReadOnlyDictionary<string, double> Speeds = new Dictionary<string, double>
    {
        ["slow"] = 1,
        ["normal"] = 4,
        ["fast"] = 12,
    };

    private readonly object _gate = new();
    private CityModel _model = NewModel("normal", clock);
    private string _scenario = "normal";
    private string _speed = "normal";
    private bool _sendTexts;
    private bool _running;
    private DateTimeOffset? _startedAt;
    private int _ticks;

    public double MaxRunMinutes => double.TryParse(config["Simulator:MaxRunMinutes"], out var m) && m > 0 ? m : 30;

    public bool Running
    {
        get
        {
            lock (_gate)
            {
                return _running;
            }
        }
    }

    private static CityModel NewModel(string scenarioId, TimeProvider clock)
    {
        var scenario = SimCatalog.Scenarios.First(s => s.Id == scenarioId);
        var today = clock.GetUtcNow().UtcDateTime.Date; // Accra is on UTC all year
        var model = new CityModel(seed: 2026, start: new DateTimeOffset(today.AddHours(scenario.StartHour), TimeSpan.Zero));
        model.Say("system", "neutral", $"Simulated Accra ready: {scenario.Name.ToLowerInvariant()}, starting at {scenario.StartHour:00}:00.");
        return model;
    }

    public (SimulatorStateDto? State, string? Error) Start(SimulatorStartRequest request)
    {
        var scenario = string.IsNullOrWhiteSpace(request.Scenario) ? "normal" : request.Scenario.Trim().ToLowerInvariant();
        var speed = string.IsNullOrWhiteSpace(request.Speed) ? "normal" : request.Speed.Trim().ToLowerInvariant();
        if (SimCatalog.Scenarios.All(s => s.Id != scenario))
        {
            return (null, $"Scenario must be one of {string.Join(", ", SimCatalog.Scenarios.Select(s => s.Id))}.");
        }
        if (!Speeds.ContainsKey(speed))
        {
            return (null, $"Speed must be one of {string.Join(", ", Speeds.Keys)}.");
        }
        lock (_gate)
        {
            if (!_running || scenario != _scenario)
            {
                _model = NewModel(scenario, clock);
                _ticks = 0;
                var def = SimCatalog.Scenarios.First(s => s.Id == scenario);
                if (def.EventId is not null)
                {
                    // Give the city half an hour of a normal day before the event, so the change shows.
                    for (var i = 0; i < 6; i++)
                    {
                        _model.Step(5);
                    }
                    _model.CollectedBins.Clear();
                    _model.NewlyUrgent.Clear();
                    _model.Trigger(def.EventId);
                }
            }
            _scenario = scenario;
            _speed = speed;
            _sendTexts = request.SendTexts ?? false;
            _running = true;
            _startedAt = clock.GetUtcNow();
            _model.Say("system", "neutral", _sendTexts
                ? "Simulator started. Urgent alerts will text people signed up in that area."
                : "Simulator started. Texts are off, so alerts show here only.");
            return (Snapshot(), null);
        }
    }

    public SimulatorStateDto Stop(string reason = "Simulator stopped.")
    {
        lock (_gate)
        {
            if (_running)
            {
                _running = false;
                _model.Say("system", "neutral", reason);
            }
            return Snapshot();
        }
    }

    public SimulatorStateDto Reset()
    {
        lock (_gate)
        {
            _running = false;
            _model = NewModel(_scenario, clock);
            _ticks = 0;
            _startedAt = null;
            return Snapshot();
        }
    }

    public (SimulatorStateDto? State, string? Error) Trigger(SimulatorEventRequest request)
    {
        var id = request.Event?.Trim().ToLowerInvariant() ?? "";
        lock (_gate)
        {
            if (!_running)
            {
                return (null, "Start the simulator first.");
            }
            return _model.Trigger(id)
                ? (Snapshot(), null)
                : (null, $"Event must be one of {string.Join(", ", SimCatalog.Events.Select(e => e.Id))}.");
        }
    }

    /// <summary>One tick: moves the city on and returns what the worker should write. Null when stopped.</summary>
    public SimStepOutput? Tick()
    {
        lock (_gate)
        {
            if (!_running)
            {
                return null;
            }
            if (_startedAt is { } started && (clock.GetUtcNow() - started).TotalMinutes >= MaxRunMinutes)
            {
                _running = false;
                _model.Say("system", "neutral", $"Simulator stopped by itself after {MaxRunMinutes:0} minutes.");
                return null;
            }
            _model.Step(Speeds[_speed]);
            _ticks++;
            var collected = _model.CollectedBins.ToList();
            _model.CollectedBins.Clear();
            var urgent = _sendTexts ? _model.NewlyUrgent.Where(i => i.Kind is "flood" or "power" or "air").ToList() : [];
            _model.NewlyUrgent.Clear();
            foreach (var i in urgent)
            {
                i.Texted = true;
            }
            // Copies of the zone readings, so the worker can write them without holding the lock.
            var zones = _model.Zones.Select(z => new ZoneState(z.Def)
            {
                Vehicles = z.Vehicles,
                SpeedKmh = z.SpeedKmh,
                BinFillPct = z.BinFillPct,
                TrueKw = z.TrueKw,
                MeterKw = z.MeterKw,
                VoltageV = z.VoltageV,
                Pm25 = z.Pm25,
                Aqi = z.Aqi,
            }).ToList();
            return new SimStepOutput(zones, collected, urgent, PushTelemetry: _ticks % 2 == 0, PushAir: _ticks % 8 == 0);
        }
    }

    public void Note(string kind, string tone, string text)
    {
        lock (_gate)
        {
            _model.Say(kind, tone, text);
        }
    }

    public SimulatorStateDto State()
    {
        lock (_gate)
        {
            return Snapshot();
        }
    }

    public CityLiveDto Live()
    {
        lock (_gate)
        {
            var s = Snapshot();
            return new CityLiveDto(_running || _ticks > 0, s.SimTime, s.RainMmPerHr, s.Drains, s.Incidents.Where(i => i.ResolvedAt is null).ToList());
        }
    }

    private SimulatorStateDto Snapshot()
    {
        var m = _model;
        var open = m.Incidents.Where(i => i.ResolvedAt is null).ToList();
        string ZoneStateWord(string zoneId) =>
            open.Any(i => i.ZoneId == zoneId && i.Severity == "act") ? "act" : open.Any(i => i.ZoneId == zoneId) ? "watch" : "good";
        static string DrainWord(double level) => level >= 90 ? "act" : level >= 75 ? "watch" : "good";

        return new SimulatorStateDto(
            _running,
            _scenario,
            _speed,
            _sendTexts,
            m.Now,
            _startedAt,
            _running && _startedAt is { } st ? st.AddMinutes(MaxRunMinutes) : null,
            _ticks,
            m.RainMmPerHr,
            m.Zones.Select(z => new SimZoneDto(
                z.Def.Id, z.Def.Name, z.Def.Corridor, z.Def.Lat, z.Def.Lng,
                Math.Round(z.Vehicles, 1), Math.Round(z.SpeedKmh, 1), Math.Round(z.BinFillPct, 1), Math.Round(z.TrueKw, 1),
                Math.Round(z.MeterKw, 1), Math.Round(z.VoltageV, 1), Math.Round(z.Pm25, 1), z.Aqi, ZoneStateWord(z.Def.Id))).ToList(),
            m.Drains.Select(d => new SimDrainDto(
                d.Def.Id, d.Def.Name, d.Def.ZoneId, d.Def.Lat, d.Def.Lng, Math.Round(d.LevelPct, 1), Math.Round(d.PeakPct, 1), DrainWord(d.LevelPct))).ToList(),
            new SimTruckDto(CityModel.TruckPlate, m.Truck.ZoneId, m.Truck.TargetZoneId, Math.Round(m.Truck.Lat, 5), Math.Round(m.Truck.Lng, 5), m.Truck.BinsToday),
            m.Incidents.OrderByDescending(i => i.ResolvedAt is null).ThenByDescending(i => i.Severity == "act").ThenByDescending(i => i.StartedAt)
                .Select(i => new SimIncidentDto(i.Id, i.Kind, i.ZoneId, i.AreaName, i.Severity, i.Title, i.Detail, i.Lat, i.Lng, i.StartedAt, i.ResolvedAt, i.Texted)).ToList(),
            m.Feed.Take(60).Select(f => new SimFeedDto(f.Seq, f.At, f.Kind, f.Tone, f.Text)).ToList(),
            SimCatalog.Scenarios.Select(s => new SimOptionDto(s.Id, s.Name, s.Sub, s.Id == _scenario)).ToList(),
            SimCatalog.Events.Select(e => new SimOptionDto(e.Id, e.Name, e.Sub, m.ActiveEvents.Any(a => a.Def.Id == e.Id))).ToList());
    }
}
