#nullable enable

using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using SmartCityAccra.Api.Data;

namespace SmartCityAccra.Api.Services;

/// <summary>
/// EnsureCreated only builds a database that has no tables yet, so on the existing staging and
/// production databases it never adds the tables that came later (air, planning, proposals,
/// SDG figures, payments). This runs the model's own create script with IF NOT EXISTS on every
/// table and index, so missing ones are added and existing ones and their data are left alone.
/// </summary>
public static partial class SchemaUpgrade
{
    /// <summary>
    /// Columns added to a table after it first shipped. CREATE TABLE IF NOT EXISTS leaves an existing
    /// table as it is, so on PostgreSQL these are added here before the create script runs (the
    /// script's indexes may use them). SQLite databases (tests, local runs) are always built fresh.
    /// </summary>
    public static readonly IReadOnlyList<string> AddedColumns =
    [
        "ALTER TABLE IF EXISTS \"CitizenReports\" ADD COLUMN IF NOT EXISTS \"Category\" text NOT NULL DEFAULT ''",
        "ALTER TABLE IF EXISTS \"CitizenReports\" ADD COLUMN IF NOT EXISTS \"Latitude\" double precision NULL",
        "ALTER TABLE IF EXISTS \"CitizenReports\" ADD COLUMN IF NOT EXISTS \"Longitude\" double precision NULL",
        "ALTER TABLE IF EXISTS \"CitizenReports\" ADD COLUMN IF NOT EXISTS \"ReporterId\" text NOT NULL DEFAULT ''",
        "ALTER TABLE IF EXISTS \"CitizenReports\" ADD COLUMN IF NOT EXISTS \"UpdatedAtUtc\" timestamp with time zone NOT NULL DEFAULT now()",
    ];

    public static async Task CreateMissingTablesAsync(SmartCityDbContext db, CancellationToken ct)
    {
        if (db.Database.ProviderName?.Contains("Npgsql", StringComparison.OrdinalIgnoreCase) == true)
        {
            foreach (var statement in AddedColumns)
            {
                await db.Database.ExecuteSqlRawAsync(statement, ct);
            }
        }
        foreach (var statement in IdempotentStatements(db.Database.GenerateCreateScript()))
        {
            await db.Database.ExecuteSqlRawAsync(statement, ct);
        }
    }

    public static IReadOnlyList<string> IdempotentStatements(string script) =>
        script.Split(";", StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(s => s.StartsWith("CREATE ", StringComparison.OrdinalIgnoreCase))
            .Select(s => CreateIndex().Replace(CreateTable().Replace(s, "CREATE TABLE IF NOT EXISTS "), "CREATE $1INDEX IF NOT EXISTS "))
            .ToList();

    [GeneratedRegex(@"^CREATE TABLE (?!IF NOT EXISTS)", RegexOptions.IgnoreCase)]
    private static partial Regex CreateTable();

    [GeneratedRegex(@"^CREATE (UNIQUE )?INDEX (?!IF NOT EXISTS)", RegexOptions.IgnoreCase)]
    private static partial Regex CreateIndex();
}
