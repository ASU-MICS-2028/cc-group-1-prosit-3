#nullable enable

namespace SmartCityAccra.Api.Models;

public sealed record RemoteModuleDescriptor(
    string Id,
    string RemoteEntryName,
    string RemoteEntryUrl,
    int DevPort,
    string FallbackTitle,
    string BasePath,
    IReadOnlyList<string> Permissions);

public sealed record RoleDescriptor(
    string Role,
    string Label,
    string Agency,
    string DefaultPath);

public sealed record ShellRegistryResponse(
    string Role,
    string Label,
    string Agency,
    string DefaultPath,
    IReadOnlyList<RemoteModuleDescriptor> Remotes,
    IReadOnlyList<RoleDescriptor> AvailableRoles);
