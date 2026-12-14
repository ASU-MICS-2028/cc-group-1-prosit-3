#nullable enable

using System.Net;
using System.Net.Http.Json;
using SmartCityAccra.Api.Models;
using SmartCityAccra.Api.Services;
using Xunit;

namespace SmartCityAccra.Tests;

public sealed class ReportTests : IDisposable
{
    // A 1x1 JPEG header is enough for the type check; the bytes after it are not decoded.
    private static readonly string TinyJpeg = Convert.ToBase64String([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0xFF, 0xD9]);

    private readonly CivicApiFactory _factory = new();
    private readonly HttpClient _client;

    public ReportTests() => _client = _factory.CreateClient();

    public void Dispose() => _factory.Dispose();

    private HttpRequestMessage As(HttpMethod method, string path, string role, string user, object? body = null)
    {
        var req = new HttpRequestMessage(method, path);
        TestAuth.Apply(req.Headers, _factory.Services, role);
        req.Headers.Add("X-User-Id", user);
        if (body is not null)
        {
            req.Content = JsonContent.Create(body);
        }
        return req;
    }

    private static CreateCitizenReportRequest Bin(string? photo = null, string? id = null) =>
        new(id, "Bin overflowing", "waste", "AMA Waste", "MAKOLA", "Makola market", "By the fish market", false, "bin", 5.5486, -0.2101, photo);

    [Fact]
    public async Task Resident_Sends_Report_With_Photo_And_Staff_Sees_It()
    {
        var sent = await _client.SendAsync(As(HttpMethod.Post, "/api/v1/reports", "resident", "dev-ama", Bin(TinyJpeg)));
        Assert.Equal(HttpStatusCode.Created, sent.StatusCode);
        var report = await sent.Content.ReadFromJsonAsync<CitizenReportDto>();
        Assert.NotNull(report);
        Assert.True(report.HasPhoto);
        Assert.Equal("new", report.Status);
        Assert.Equal("MAKOLA", report.ZoneId);
        Assert.Equal($"/api/v1/reports/{report.Id}/photo", report.PhotoUrl);

        // Staff see it in the waste queue, with its photo.
        var staff = await _client.SendAsync(As(HttpMethod.Get, "/api/v1/reports?domain=waste", "ama_official", "officer-1"));
        var queue = await staff.Content.ReadFromJsonAsync<List<CitizenReportDto>>();
        Assert.Contains(queue!, r => r.Id == report.Id);
        var photo = await _client.SendAsync(As(HttpMethod.Get, report.PhotoUrl!, "ama_official", "officer-1"));
        Assert.Equal(HttpStatusCode.OK, photo.StatusCode);
        Assert.Equal("image/jpeg", photo.Content.Headers.ContentType?.MediaType);

        // Not in the energy queue.
        var energy = await (await _client.SendAsync(As(HttpMethod.Get, "/api/v1/reports?domain=energy", "ama_official", "officer-1"))).Content.ReadFromJsonAsync<List<CitizenReportDto>>();
        Assert.DoesNotContain(energy!, r => r.Id == report.Id);
    }

    [Fact]
    public async Task Residents_See_Only_Their_Own_Reports()
    {
        var mine = await (await _client.SendAsync(As(HttpMethod.Post, "/api/v1/reports", "resident", "dev-a", Bin()))).Content.ReadFromJsonAsync<CitizenReportDto>();
        await _client.SendAsync(As(HttpMethod.Post, "/api/v1/reports", "resident", "dev-b", Bin()));

        var list = await (await _client.SendAsync(As(HttpMethod.Get, "/api/v1/reports", "resident", "dev-a"))).Content.ReadFromJsonAsync<List<CitizenReportDto>>();
        Assert.Single(list!);
        Assert.Equal(mine!.Id, list![0].Id);

        Assert.Equal(HttpStatusCode.NotFound, (await _client.SendAsync(As(HttpMethod.Get, $"/api/v1/reports/{mine.Id}", "resident", "dev-b"))).StatusCode);
    }

    [Fact]
    public async Task Only_Staff_Change_State()
    {
        var report = await (await _client.SendAsync(As(HttpMethod.Post, "/api/v1/reports", "resident", "dev-a", Bin()))).Content.ReadFromJsonAsync<CitizenReportDto>();

        var denied = await _client.SendAsync(As(HttpMethod.Patch, $"/api/v1/reports/{report!.Id}/status", "resident", "dev-a", new UpdateReportStatusRequest("resolved")));
        Assert.Equal(HttpStatusCode.Forbidden, denied.StatusCode);

        var bad = await _client.SendAsync(As(HttpMethod.Patch, $"/api/v1/reports/{report.Id}/status", "ama_official", "officer-1", new UpdateReportStatusRequest("closed")));
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);

        var ok = await _client.SendAsync(As(HttpMethod.Patch, $"/api/v1/reports/{report.Id}/status", "ama_official", "officer-1", new UpdateReportStatusRequest("assigned")));
        Assert.Equal(HttpStatusCode.OK, ok.StatusCode);

        var seen = await (await _client.SendAsync(As(HttpMethod.Get, $"/api/v1/reports/{report.Id}", "resident", "dev-a"))).Content.ReadFromJsonAsync<CitizenReportDto>();
        Assert.Equal("assigned", seen!.Status);
    }

    [Fact]
    public async Task A_Phone_Made_Id_Is_Kept_And_A_Retry_Is_Not_Sent_Twice()
    {
        var first = await _client.SendAsync(As(HttpMethod.Post, "/api/v1/reports", "resident", "dev-a", Bin(id: "R-4821")));
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        var again = await _client.SendAsync(As(HttpMethod.Post, "/api/v1/reports", "resident", "dev-a", Bin(id: "R-4821")));
        Assert.Equal(HttpStatusCode.OK, again.StatusCode);
        Assert.Equal("R-4821", (await again.Content.ReadFromJsonAsync<CitizenReportDto>())!.Id);

        // Someone else sending the same id gets a new report, never the first one back.
        var other = await (await _client.SendAsync(As(HttpMethod.Post, "/api/v1/reports", "resident", "dev-b", Bin(id: "R-4821")))).Content.ReadFromJsonAsync<CitizenReportDto>();
        Assert.NotEqual("R-4821", other!.Id);

        var mine = await (await _client.SendAsync(As(HttpMethod.Get, "/api/v1/reports", "resident", "dev-a"))).Content.ReadFromJsonAsync<List<CitizenReportDto>>();
        Assert.Single(mine!);
    }

    [Fact]
    public void Existing_Reports_Table_Gets_The_New_Columns()
    {
        Assert.All(SchemaUpgrade.AddedColumns, s => Assert.StartsWith("ALTER TABLE IF EXISTS \"CitizenReports\" ADD COLUMN IF NOT EXISTS", s));
        Assert.Equal(5, SchemaUpgrade.AddedColumns.Count);
    }

    [Theory]
    [InlineData("water", "MAKOLA", null)]
    [InlineData("waste", "MARS", null)]
    [InlineData("waste", "MAKOLA", "bm90IGFuIGltYWdl")]
    public async Task Bad_Reports_Are_Refused(string domain, string zone, string? photo)
    {
        var body = Bin(photo) with { Domain = domain, ZoneId = zone };
        var res = await _client.SendAsync(As(HttpMethod.Post, "/api/v1/reports", "resident", "dev-a", body));
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }
}
