#nullable enable

using System.Text.Json;

namespace SmartCityAccra.Api.Services;

public interface IMapReduceArtifactService
{
    Task<JsonElement> GetMapReduceOutputsAsync(CancellationToken ct);
    Task<JsonElement> GetAblationResultsAsync(CancellationToken ct);
    Task<JsonElement> GetEstimationMetricsAsync(CancellationToken ct);
    Task<JsonElement> GetMlForecastMetricsAsync(CancellationToken ct);
}

public sealed class MapReduceArtifactService(IHostEnvironment environment) : IMapReduceArtifactService
{
    private static readonly JsonElement FallbackMapReduce = JsonDocument.Parse("""
        {
          "runtime_sec": 0.45,
          "job1_traffic_profiles_count": 960,
          "job1_top10_congested_intersections": [
            { "intersection_id": "CIRCLE_INT_01", "hour": 18, "avg_vehicles": 112.4, "max_vehicles": 140, "min_speed_kmh": 8.2, "readings": 180 }
          ],
          "job2_energy_profiles_count": 192,
          "job2_flagged_anomaly_hours": 15,
          "job2_top_anomalies": [
            { "neighbourhood_id": "MAKOLA", "hour": 13, "mean_kwh": 6.4, "variance_kwh": 9.8, "mean_voltage_v": 212.1, "anomaly_flag": true, "readings": 390 }
          ],
          "job3_waste_zone_readiness": [
            { "zone_id": "MAKOLA", "total_bins": 10, "critical_bins_count": 4, "pct_over_threshold": 40.0, "avg_latest_fill_pct": 68.5, "priority_dispatch": true }
          ],
          "job4_best_dispatch_window_per_zone": [
            { "zone_id": "MAKOLA", "hour": 11, "avg_fill_pct": 58.2, "avg_speed_kmh": 38.4, "dispatch_efficiency_score": 41.2, "recommended_window": true }
          ]
        }
        """).RootElement.Clone();

    private static readonly JsonElement FallbackAblations = JsonDocument.Parse("""
        {
          "combiner_ablation": {
            "record_reduction_pct": 84.7,
            "byte_reduction_pct": 84.23,
            "exact_numerical_equivalence": true
          },
          "skew_ablation": {
            "num_reducers": 4,
            "naive_max_to_mean_ratio": 1.629,
            "composite_max_to_mean_ratio": 1.072
          }
        }
        """).RootElement.Clone();

    private static readonly JsonElement FallbackEstimation = JsonDocument.Parse("""
        {
          "energy_wls_loss_pct": 17.85,
          "energy_flagged_zones": ["MAKOLA", "MADINA"],
          "traffic_rmse_improvement_pct": 23.31
        }
        """).RootElement.Clone();

    private static readonly JsonElement FallbackMlForecast = JsonDocument.Parse("""
        {
          "naive_mae": 2.821,
          "ml_mae": 0.659,
          "mae_improvement_pct": 76.64,
          "beats_baseline": true
        }
        """).RootElement.Clone();

    public Task<JsonElement> GetMapReduceOutputsAsync(CancellationToken ct)
    {
        return LoadArtifactAsync("smartcity_mapreduce_outputs.json", FallbackMapReduce, ct);
    }

    public Task<JsonElement> GetAblationResultsAsync(CancellationToken ct)
    {
        return LoadArtifactAsync("ablation_results.json", FallbackAblations, ct);
    }

    public Task<JsonElement> GetEstimationMetricsAsync(CancellationToken ct)
    {
        return LoadArtifactAsync("state_estimation_metrics.json", FallbackEstimation, ct);
    }

    public Task<JsonElement> GetMlForecastMetricsAsync(CancellationToken ct)
    {
        return LoadArtifactAsync("ml_forecast_metrics.json", FallbackMlForecast, ct);
    }

    private async Task<JsonElement> LoadArtifactAsync(string fileName, JsonElement fallback, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        var candidatePaths = new[]
        {
            Path.Combine(environment.ContentRootPath, "..", "..", "docs", "figures", fileName),
            Path.Combine(environment.ContentRootPath, "data", fileName),
        };

        foreach (var path in candidatePaths)
        {
            if (!File.Exists(path))
            {
                continue;
            }
            await using var stream = File.OpenRead(path);
            using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct);
            return doc.RootElement.Clone();
        }

        return fallback;
    }
}
