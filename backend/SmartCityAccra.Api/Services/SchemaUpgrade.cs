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
    public static async Task CreateMissingTablesAsync(SmartCityDbContext db, CancellationToken ct)
    {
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
