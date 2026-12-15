#nullable enable

using SmartCityAccra.Api.Models;

namespace SmartCityAccra.Api.Simulation;

public sealed record SimulatorStartRequest(string? Scenario, string? Speed, bool? SendTexts, string? Route = null);

public sealed record SimulatorEventRequest(string? Event);

public sealed record SimZoneDto(
    string Id, string Name, string Corridor, double Lat, double Lng,
    double Vehicles, double SpeedKmh, double BinFillPct, double LoadKw, double MeterKw, double VoltageV, double Pm25, int Aqi, string State);

public sealed record SimDrainDto(string Id, string Name, string ZoneId, double Lat, double Lng, double LevelPct, double PeakPct, string State, string? Crew = null);

public sealed record SimTruckDto(string Plate, string ZoneId, string? HeadingTo, double Lat, double Lng, int BinsToday);

public sealed record SimIncidentDto(
    string Id, string Kind, string ZoneId, string AreaName, string Severity, string Title, string Detail,
    double Lat, double Lng, DateTimeOffset StartedAt, DateTimeOffset? ResolvedAt, bool Texted,
    string ResidentDetail = "");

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
    IReadOnlyList<SimOptionDto> Events,
    bool Autonomous,
    string Phase,
    string PhaseNote,
    bool Abnormal,
    string? LastDecision,
    SimPipelineDto Pipeline);

/// <summary>
/// How the city's readings reach the app. "api": the simulator writes them straight into the API.
/// "cloud": it hands them to the edge gateways (analytics/generator/edge_gateway.py --from-sim), which
/// publish to AWS IoT Core, and they come back through Kinesis and the ingest Lambda like real sensors.
/// </summary>
public sealed record SimPipelineDto(
    string Route,
    string Environment,
    int ReadingsSent,
    DateTimeOffset? LastSentAt,
    int ReadingsPickedUp,
    DateTimeOffset? GatewaySeenAt,
    bool GatewayConnected,
    int ReadingsArrived,
    DateTimeOffset? LastArrivedAt,
    double? SecondsToArrive);

/// <summary>One reading as an edge gateway publishes it to IoT Core (same shape as edge_gateway.py).</summary>
public sealed record GatewayReading(string Domain, string DeviceId, string ZoneId, double PrimaryValue, double? SecondaryValue, DateTimeOffset TimestampUtc, string Env);

/// <summary>One zone's batch for one tick, waiting for that zone's gateway to publish it.</summary>
public sealed record GatewayBatch(int Seq, string ZoneId, string Thing, IReadOnlyList<GatewayReading> Readings);

public sealed record GatewayOutboxDto(string Environment, int NextSeq, bool Running, IReadOnlyList<GatewayBatch> Batches);

public sealed record SimDrainReading(string Id, string ZoneId, double LevelPct);

/// <summary>One area as residents may see it: air, road speed and the fullest public bin. No grid readings.</summary>
public sealed record CityLiveZoneDto(string Id, string Name, int Aqi, double SpeedKmh, double BinFillPct, string State);

/// <summary>What residents' screens read: open incidents, drain levels and each area's air and roads, nothing staff-only.</summary>
public sealed record CityLiveDto(
    bool Simulated,
    DateTimeOffset SimTime,
    double RainMmPerHr,
    IReadOnlyList<SimDrainDto> Drains,
    IReadOnlyList<SimIncidentDto> Incidents,
    IReadOnlyList<CityLiveZoneDto>? Zones = null);

/// <summary>Work the background worker does after a step, outside the lock: API writes and texts.</summary>
public sealed record SimStepOutput(
    string Route,
    IReadOnlyList<ZoneState> Zones,
    IReadOnlyList<SimDrainReading> Drains,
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
    public static readonly IReadOnlyList<string> Routes = ["api", "cloud"];

    /// <summary>Production or staging; goes on every cloud reading so the ingest Lambda sends it back to this API only.</summary>
    public string Environment { get; } = new[] { config["APP_ENV"], config["Simulator:Environment"], "local" }
        .First(v => !string.IsNullOrWhiteSpace(v))!.Trim().ToLowerInvariant();

    private const int OutboxMax = 400;
    private readonly List<GatewayBatch> _outbox = [];
    private int _outboxSeq;
    private int _readingsSent;
    private DateTimeOffset? _lastSentAt;
    private int _readingsPickedUp;
    private DateTimeOffset? _gatewaySeenAt;
    private int _readingsArrived;
    private DateTimeOffset? _lastArrivedAt;
    private readonly Queue<double> _latencies = new();
    private readonly HashSet<string> _simDevices = SimCatalog.Zones
        .SelectMany(z => new[] { $"SIM_CAM_{z.Id}", z.BinId, $"SIM_METER_{z.Id}" })
        .ToHashSet(StringComparer.OrdinalIgnoreCase);
    private string _route = "api";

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
        // The self-running city gets a new seed each time, so no two demos play out the same.
        var seed = scenarioId == "auto" ? (int)(clock.GetUtcNow().ToUnixTimeSeconds() % int.MaxValue) : 2026;
        var model = new CityModel(seed, start: new DateTimeOffset(today.AddHours(scenario.StartHour), TimeSpan.Zero)) { Autonomous = scenarioId == "auto" };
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
        var route = string.IsNullOrWhiteSpace(request.Route) ? null : request.Route.Trim().ToLowerInvariant();
        if (route is not null && !Routes.Contains(route))
        {
            return (null, $"Route must be one of {string.Join(", ", Routes)}.");
        }
        lock (_gate)
        {
            if (!_running || scenario != _scenario)
            {
                _model = NewModel(scenario, clock);
                _ticks = 0;
                ResetCounters();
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
            if (route is not null && route != _route)
            {
                _route = route;
                _outbox.Clear();
            }
            _running = true;
            _startedAt = clock.GetUtcNow();
            _model.Say("system", "neutral", _sendTexts
                ? "Simulator started. Urgent alerts will text people signed up in that area."
                : "Simulator started. Texts are off, so alerts show here only.");
            _model.Say("system", "neutral", _route == "cloud"
                ? "Readings go to the edge gateways, then IoT Core, Kinesis and the ingest Lambda before the app sees them."
                : "Readings go straight into the API.");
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
            ResetCounters();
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
            var drains = _model.Drains.Select(d => new SimDrainReading(d.Def.Id, d.Def.ZoneId, d.LevelPct)).ToList();
            return new SimStepOutput(_route, zones, drains, collected, urgent, PushTelemetry: _ticks % 2 == 0, PushAir: _ticks % 8 == 0);
        }
    }

    /// <summary>Cloud route: one batch per zone for its gateway to publish, as edge_gateway.py would.</summary>
    public void Publish(IReadOnlyList<ZoneState> zones, IReadOnlyList<SimDrainReading> drains, DateTimeOffset now)
    {
        lock (_gate)
        {
            foreach (var z in zones)
            {
                var id = z.Def.Id;
                var readings = new List<GatewayReading>
                {
                    new("traffic", $"SIM_CAM_{id}", id, Math.Round(z.Vehicles, 1), null, now, Environment),
                    new("waste", z.Def.BinId, id, Math.Round(z.BinFillPct, 1), null, now, Environment),
                    new("energy", $"SIM_METER_{id}", id, Math.Round(z.MeterKw, 2), Math.Round(z.VoltageV, 2), now, Environment),
                    new("air", z.Def.StationId, id, Math.Round(z.Pm25, 1), null, now, Environment),
                };
                readings.AddRange(drains.Where(d => d.ZoneId == id)
                    .Select(d => new GatewayReading("flood", $"DRN_{d.Id}", id, Math.Round(d.LevelPct, 1), null, now, Environment)));
                _outbox.Add(new GatewayBatch(++_outboxSeq, id, GatewayThing(id), readings));
                _readingsSent += readings.Count;
            }
            _lastSentAt = now;
            if (_outbox.Count > OutboxMax)
            {
                _outbox.RemoveRange(0, _outbox.Count - OutboxMax); // a gateway that is away too long misses the oldest
            }
        }
    }

    /// <summary>Straight route: counts readings the worker wrote into the API itself.</summary>
    public void CountDirect(int readings, DateTimeOffset now)
    {
        lock (_gate)
        {
            _readingsSent += readings;
            _readingsArrived += readings;
            _lastSentAt = now;
            _lastArrivedAt = now;
        }
    }

    private void ResetCounters()
    {
        _outbox.Clear();
        _readingsSent = 0;
        _readingsPickedUp = 0;
        _readingsArrived = 0;
        _lastSentAt = null;
        _lastArrivedAt = null;
        _latencies.Clear();
    }

    /// <summary>Same thing names as deploy/terraform/iot.tf and edge_gateway.py.</summary>
    public static string GatewayThing(string zoneId) => "smartcity-gw-" + zoneId.ToLowerInvariant().Replace('_', '-');

    /// <summary>What the gateways have not published yet. Each call counts as the gateways checking in.</summary>
    public GatewayOutboxDto TakeForGateways(int after, int max)
    {
        lock (_gate)
        {
            var batches = _outbox.Where(b => b.Seq > after).Take(Math.Clamp(max, 1, 200)).ToList();
            _gatewaySeenAt = clock.GetUtcNow();
            _readingsPickedUp += batches.Sum(b => b.Readings.Count);
            // With nothing new, nextSeq is where the city is now, so a gateway that starts late (or outlived an API restart) begins there.
            return new GatewayOutboxDto(Environment, batches.Count > 0 ? batches[^1].Seq : Math.Clamp(after, 0, _outboxSeq), _running, batches);
        }
    }

    /// <summary>Called when the ingest Lambda posts readings: counts the city's own and how long they took.</summary>
    public void NoteArrivals(IReadOnlyList<TelemetryReadingRequest> readings)
    {
        var now = clock.GetUtcNow();
        lock (_gate)
        {
            if (_startedAt is null)
            {
                return;
            }
            foreach (var r in readings)
            {
                if (!_simDevices.Contains(r.DeviceId) || r.TimestampUtc is not { } sent || sent < _startedAt.Value.AddMinutes(-1))
                {
                    continue;
                }
                _readingsArrived++;
                _lastArrivedAt = now;
                var seconds = (now - sent).TotalSeconds;
                if (seconds is >= 0 and < 600)
                {
                    _latencies.Enqueue(seconds);
                    if (_latencies.Count > 60)
                    {
                        _latencies.Dequeue();
                    }
                }
            }
        }
    }

    /// <summary>
    /// Staff sent a drain crew. The simulated city is the only place drains are measured, so the crew acts there:
    /// it reaches the drain after a short sim drive and lets the water out faster while it clears the grates.
    /// False when the simulator has not run, there is no such drain, or a crew is already on it.
    /// </summary>
    public bool SendDrainCrew(string drainId, string team)
    {
        lock (_gate)
        {
            return (_running || _ticks > 0) && _model.SendDrainCrew(drainId, team);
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
            var zones = s.Zones.Select(z => new CityLiveZoneDto(z.Id, z.Name, z.Aqi, z.SpeedKmh, z.BinFillPct, z.State)).ToList();
            return new CityLiveDto(_running || _ticks > 0, s.SimTime, s.RainMmPerHr, s.Drains, s.Incidents.Where(i => i.ResolvedAt is null).ToList(), zones);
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
                d.Def.Id, d.Def.Name, d.Def.ZoneId, d.Def.Lat, d.Def.Lng, Math.Round(d.LevelPct, 1), Math.Round(d.PeakPct, 1), DrainWord(d.LevelPct), d.Crew)).ToList(),
            new SimTruckDto(CityModel.TruckPlate, m.Truck.ZoneId, m.Truck.TargetZoneId, Math.Round(m.Truck.Lat, 5), Math.Round(m.Truck.Lng, 5), m.Truck.BinsToday),
            m.Incidents.OrderByDescending(i => i.ResolvedAt is null).ThenByDescending(i => i.Severity == "act").ThenByDescending(i => i.StartedAt)
                .Select(i => new SimIncidentDto(i.Id, i.Kind, i.ZoneId, i.AreaName, i.Severity, i.Title, i.Detail, i.Lat, i.Lng, i.StartedAt, i.ResolvedAt, i.Texted, i.ResidentDetail)).ToList(),
            m.Feed.Take(60).Select(f => new SimFeedDto(f.Seq, f.At, f.Kind, f.Tone, f.Text)).ToList(),
            SimCatalog.Scenarios.Select(s => new SimOptionDto(s.Id, s.Name, s.Sub, s.Id == _scenario)).ToList(),
            SimCatalog.Events.Select(e => new SimOptionDto(e.Id, e.Name, e.Sub, m.ActiveEvents.Any(a => a.Def.Id == e.Id))).ToList(),
            m.Autonomous,
            m.Phase,
            m.PhaseNote,
            m.Abnormal,
            m.LastDecision,
            new SimPipelineDto(
                _route,
                Environment,
                _readingsSent,
                _lastSentAt,
                _readingsPickedUp,
                _gatewaySeenAt,
                _gatewaySeenAt is { } seen && (clock.GetUtcNow() - seen).TotalSeconds < 20,
                _readingsArrived,
                _lastArrivedAt,
                _latencies.Count == 0 ? null : Math.Round(_latencies.Average(), 1)));
    }
}
