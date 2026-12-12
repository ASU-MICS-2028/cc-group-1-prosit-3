#nullable enable

using SmartCityAccra.Api.Models;

namespace SmartCityAccra.Api.Services;

public interface IShellRegistryService
{
    ShellRegistryResponse GetRegistryForRole(string? rawRole, bool includeAll = false);
}

public sealed class ShellRegistryService(
    IConfiguration configuration,
    IHostEnvironment environment) : IShellRegistryService
{
    private static readonly IReadOnlyList<RoleDescriptor> Roles =
    [
        new("AMA_ADMIN", "AMA City Executive", "AMA Command", "/overview"),
        new("WASTE_OFFICIAL", "AMA Sanitation Officer", "BorlaOps", "/waste/ops"),
        new("WASTE_DRIVER", "Waste Truck Driver", "BorlaFleet", "/waste/driver"),
        new("POWER_OFFICIAL", "ECG Grid Engineer", "VoltWatch SCADA", "/power"),
        new("TRAFFIC_OFFICIAL", "Urban Roads / MTTD", "LanePulse Ops", "/traffic"),
        new("CITIZEN", "Accra Resident / Commuter", "Citizen Apps (6 MFEs)", "/citizen"),
        new("BUSINESS_OWNER", "Makola Market / Business", "Commercial Apps (6 MFEs)", "/borlapass/business"),
    ];

    private static readonly IReadOnlyDictionary<string, string> RoleAliases =
        new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["ama_official"] = "AMA_ADMIN",
            ["admin"] = "AMA_ADMIN",
            ["driver"] = "WASTE_DRIVER",
            ["resident"] = "CITIZEN",
            ["subscriber"] = "CITIZEN",
        };

    public ShellRegistryResponse GetRegistryForRole(string? rawRole, bool includeAll = false)
    {
        var normalizedRole = NormalizeRole(rawRole);
        var roleMeta = Roles.FirstOrDefault(r =>
            r.Role.Equals(normalizedRole, StringComparison.OrdinalIgnoreCase)) ?? Roles[0];

        var allRemotes = BuildCatalog();
        var filteredRemotes = includeAll
            ? allRemotes
            : allRemotes
                .Where(remote => remote.Permissions.Contains(roleMeta.Role, StringComparer.OrdinalIgnoreCase))
                .ToList();

        return new ShellRegistryResponse(
            roleMeta.Role,
            roleMeta.Label,
            roleMeta.Agency,
            roleMeta.DefaultPath,
            filteredRemotes,
            Roles);
    }

    private static string NormalizeRole(string? rawRole)
    {
        if (string.IsNullOrWhiteSpace(rawRole))
        {
            return "AMA_ADMIN";
        }

        var trimmed = rawRole.Trim();
        if (RoleAliases.TryGetValue(trimmed, out var mapped))
        {
            return mapped;
        }

        return trimmed.ToUpperInvariant();
    }

    private IReadOnlyList<RemoteModuleDescriptor> BuildCatalog()
    {
        var configuredRelative = configuration.GetValue<bool?>("ShellRegistry:UseRelativeUrls");
        var useRelative = configuredRelative ?? environment.IsProduction();

        return
        [
            CreateRemote("overview", "overviewMf", 3001, "AMA City Command", "/overview",
                ["AMA_ADMIN", "WASTE_OFFICIAL", "POWER_OFFICIAL", "TRAFFIC_OFFICIAL"], useRelative),
            CreateRemote("waste", "wasteMf", 3002, "BorlaOps & BorlaFleet", "/waste",
                ["AMA_ADMIN", "WASTE_OFFICIAL", "WASTE_DRIVER"], useRelative),
            CreateRemote("power", "powerMf", 3003, "VoltWatch SCADA", "/power",
                ["AMA_ADMIN", "POWER_OFFICIAL"], useRelative),
            CreateRemote("traffic", "trafficMf", 3004, "LanePulse Ops", "/traffic",
                ["AMA_ADMIN", "TRAFFIC_OFFICIAL"], useRelative),
            CreateRemote("borlapass", "borlaPassMf", 3005, "BorlaPass (Waste)", "/borlapass",
                ["AMA_ADMIN", "CITIZEN", "BUSINESS_OWNER"], useRelative),
            CreateRemote("accramove", "accraMoveMf", 3006, "AccraMove (Traffic)", "/accramove",
                ["AMA_ADMIN", "CITIZEN", "BUSINESS_OWNER"], useRelative),
            CreateRemote("myfeeder", "myFeederMf", 3007, "MyFeeder (Power)", "/myfeeder",
                ["AMA_ADMIN", "CITIZEN", "BUSINESS_OWNER"], useRelative),
            CreateRemote("citizen", "accraLifeMf", 3008, "AccraLife (Citizen home)", "/citizen",
                ["AMA_ADMIN", "CITIZEN", "BUSINESS_OWNER"], useRelative),
            CreateRemote("planning", "accraPlanMf", 3009, "AccraPlan (Planning)", "/planning",
                ["AMA_ADMIN"], useRelative),
            CreateRemote("community", "accraVoiceMf", 3010, "AccraVoice (Have your say)", "/community",
                ["AMA_ADMIN", "CITIZEN", "BUSINESS_OWNER"], useRelative),
            CreateRemote("opendata", "openDataMf", 3011, "Accra Open Data", "/opendata",
                ["AMA_ADMIN", "WASTE_OFFICIAL", "WASTE_DRIVER", "POWER_OFFICIAL", "TRAFFIC_OFFICIAL", "CITIZEN", "BUSINESS_OWNER"], useRelative),
        ];
    }

    private RemoteModuleDescriptor CreateRemote(
        string id,
        string remoteEntryName,
        int devPort,
        string fallbackTitle,
        string basePath,
        IReadOnlyList<string> permissions,
        bool useRelative)
    {
        var configuredUrl = configuration[$"ShellRegistry:RemoteUrls:{id}"];
        var defaultUrl = useRelative
            ? $"/remotes/{id}/remoteEntry.js"
            : $"http://localhost:{devPort}/remoteEntry.js";

        return new RemoteModuleDescriptor(
            id,
            remoteEntryName,
            string.IsNullOrWhiteSpace(configuredUrl) ? defaultUrl : configuredUrl,
            devPort,
            fallbackTitle,
            basePath,
            permissions);
    }
}
