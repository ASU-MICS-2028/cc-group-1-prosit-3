#nullable enable

using System.Globalization;
using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;

namespace SmartCityAccra.Api.Services;

public sealed record AirFeedHour(DateTimeOffset TimeUtc, int Aqi);

public sealed record AirFeedReading(int Aqi, double Pm25, double? TemperatureC, string? RainOutlook, IReadOnlyList<AirFeedHour> Hours);

/// <summary>Live air readings for a place, or null when the feed is off or can't be reached.</summary>
public interface IAirQualityFeed
{
    Task<AirFeedReading?> GetAsync(double lat, double lng, CancellationToken ct);
}

public sealed class NoAirQualityFeed : IAirQualityFeed
{
    public Task<AirFeedReading?> GetAsync(double lat, double lng, CancellationToken ct) => Task.FromResult<AirFeedReading?>(null);
}

/// <summary>
/// Open-Meteo's free air-quality and weather APIs (no key; CAMS model data at about 11 km, hourly).
/// Readings are cached for 30 minutes per place, so the API calls out at most twice an hour per
/// station. Until the AMA's own AQ sensors post to /api/v1/air/readings this is the live source.
/// </summary>
public sealed class OpenMeteoAirQualityFeed(HttpClient http, IMemoryCache cache, ILogger<OpenMeteoAirQualityFeed> logger) : IAirQualityFeed
{
    public const string AirBase = "https://air-quality-api.open-meteo.com/v1/air-quality";
    public const string WeatherBase = "https://api.open-meteo.com/v1/forecast";
    private static readonly TimeSpan CacheFor = TimeSpan.FromMinutes(30);

    public async Task<AirFeedReading?> GetAsync(double lat, double lng, CancellationToken ct)
    {
        var key = string.Create(CultureInfo.InvariantCulture, $"air:{lat:F3}:{lng:F3}");
        if (cache.TryGetValue(key, out AirFeedReading? cached))
        {
            return cached;
        }

        try
        {
            var at = string.Create(CultureInfo.InvariantCulture, $"latitude={lat:F4}&longitude={lng:F4}&timezone=GMT");
            using var air = JsonDocument.Parse(await http.GetStringAsync($"{AirBase}?{at}&current=us_aqi,pm2_5&hourly=us_aqi&forecast_hours=13", ct));
            string? weatherJson = null;
            try
            {
                weatherJson = await http.GetStringAsync($"{WeatherBase}?{at}&current=temperature_2m&daily=precipitation_probability_max&forecast_days=7", ct);
            }
            catch (Exception problem) when (problem is HttpRequestException or TaskCanceledException)
            {
                logger.LogInformation("Weather feed not reached ({Problem}); air readings only", problem.GetType().Name);
            }

            using var weather = weatherJson is null ? null : JsonDocument.Parse(weatherJson);
            var reading = Parse(air.RootElement, weather?.RootElement);
            if (reading is not null)
            {
                cache.Set(key, reading, CacheFor);
            }
            return reading;
        }
        catch (Exception problem) when (problem is HttpRequestException or TaskCanceledException or JsonException or KeyNotFoundException or InvalidOperationException or FormatException)
        {
            logger.LogWarning("Air-quality feed not reached ({Problem}); serving stored readings", problem.GetType().Name);
            return null;
        }
    }

    public static AirFeedReading? Parse(JsonElement air, JsonElement? weather)
    {
        var current = air.GetProperty("current");
        if (current.GetProperty("us_aqi").ValueKind != JsonValueKind.Number)
        {
            return null;
        }

        var aqi = (int)Math.Round(current.GetProperty("us_aqi").GetDouble());
        var pm25 = current.TryGetProperty("pm2_5", out var pm) && pm.ValueKind == JsonValueKind.Number ? Math.Round(pm.GetDouble(), 1) : 0.0;

        var hours = new List<AirFeedHour>();
        if (air.TryGetProperty("hourly", out var hourly))
        {
            var times = hourly.GetProperty("time").EnumerateArray().ToList();
            var values = hourly.GetProperty("us_aqi").EnumerateArray().ToList();
            for (var i = 0; i < Math.Min(times.Count, values.Count); i++)
            {
                if (values[i].ValueKind == JsonValueKind.Number
                    && DateTime.TryParse(times[i].GetString(), CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal, out var t))
                {
                    hours.Add(new AirFeedHour(new DateTimeOffset(t, TimeSpan.Zero), (int)Math.Round(values[i].GetDouble())));
                }
            }
        }

        double? temperature = null;
        string? rain = null;
        if (weather is { } w)
        {
            if (w.TryGetProperty("current", out var wc) && wc.TryGetProperty("temperature_2m", out var temp) && temp.ValueKind == JsonValueKind.Number)
            {
                temperature = Math.Round(temp.GetDouble(), 0);
            }
            if (w.TryGetProperty("daily", out var daily))
            {
                var days = daily.GetProperty("time").EnumerateArray().ToList();
                var chances = daily.GetProperty("precipitation_probability_max").EnumerateArray().ToList();
                rain = "Not this week";
                for (var i = 0; i < Math.Min(days.Count, chances.Count); i++)
                {
                    if (chances[i].ValueKind == JsonValueKind.Number && chances[i].GetDouble() >= 50
                        && DateTime.TryParse(days[i].GetString(), CultureInfo.InvariantCulture, DateTimeStyles.None, out var day))
                    {
                        rain = i == 0 ? "Today" : i == 1 ? "Tomorrow" : day.DayOfWeek.ToString();
                        break;
                    }
                }
            }
        }

        return new AirFeedReading(aqi, pm25, temperature, rain, hours);
    }
}
