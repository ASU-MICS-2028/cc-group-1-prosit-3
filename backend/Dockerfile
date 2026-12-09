FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY SmartCityAccra.Api/SmartCityAccra.Api.csproj SmartCityAccra.Api/
RUN dotnet restore SmartCityAccra.Api/SmartCityAccra.Api.csproj
COPY SmartCityAccra.Api/ SmartCityAccra.Api/
RUN dotnet publish SmartCityAccra.Api/SmartCityAccra.Api.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
EXPOSE 8000
ENV ASPNETCORE_URLS=http://+:8000
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "SmartCityAccra.Api.dll"]
