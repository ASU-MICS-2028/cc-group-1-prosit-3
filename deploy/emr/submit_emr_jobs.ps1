<#
.SYNOPSIS
    Upload SmartCity Accra synthetic datasets & MapReduce jobs to S3 and submit all 4 Hadoop Streaming steps to AWS EMR.
.EXAMPLE
    .\deploy\emr\submit_emr_jobs.ps1 -Bucket "smartcity-accra-emr-group1" -ClusterId "j-XXXXXXXXXXXXX"
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$Bucket,

    [Parameter(Mandatory = $true)]
    [string]$ClusterId,

    [string]$DataDir = "analytics/data/raw"
)

$ErrorActionPreference = "Stop"

Write-Host "1/3 Syncing raw sensor data and MapReduce scripts to s3://$Bucket ..."
aws s3 sync $DataDir "s3://$Bucket/input/"
aws s3 sync "analytics/mapreduce" "s3://$Bucket/scripts/"

$steps = @(
    @{
        Name = "Job1-Traffic-Hotspots-InMapper"
        ActionOnFailure = "CONTINUE"
        Type = "STREAMING"
        Args = @(
            "-files", "s3://$Bucket/scripts/traffic_hotspots.py",
            "-mapper", "python3 traffic_hotspots.py --mode in_map",
            "-combiner", "python3 traffic_hotspots.py --mode combine",
            "-reducer", "python3 traffic_hotspots.py --mode reduce",
            "-input", "s3://$Bucket/input/traffic_readings.csv",
            "-output", "s3://$Bucket/output/traffic_hotspots"
        )
    },
    @{
        Name = "Job2-Energy-Variance-Fault-Mining"
        ActionOnFailure = "CONTINUE"
        Type = "STREAMING"
        Args = @(
            "-files", "s3://$Bucket/scripts/energy_patterns.py",
            "-mapper", "python3 energy_patterns.py --mode in_map",
            "-combiner", "python3 energy_patterns.py --mode combine",
            "-reducer", "python3 energy_patterns.py --mode reduce",
            "-input", "s3://$Bucket/input/energy_readings.csv",
            "-output", "s3://$Bucket/output/energy_patterns"
        )
    },
    @{
        Name = "Job3-Waste-Zone-Readiness"
        ActionOnFailure = "CONTINUE"
        Type = "STREAMING"
        Args = @(
            "-files", "s3://$Bucket/scripts/waste_readiness.py",
            "-mapper", "python3 waste_readiness.py --mode map",
            "-reducer", "python3 waste_readiness.py --mode reduce",
            "-input", "s3://$Bucket/input/waste_bin_readings.csv",
            "-output", "s3://$Bucket/output/waste_readiness"
        )
    },
    @{
        Name = "Job4-CrossDomain-Traffic-Waste-Join"
        ActionOnFailure = "CONTINUE"
        Type = "STREAMING"
        Args = @(
            "-files", "s3://$Bucket/scripts/waste_traffic_join.py",
            "-mapper", "python3 waste_traffic_join.py --mode map",
            "-reducer", "python3 waste_traffic_join.py --mode reduce",
            "-input", "s3://$Bucket/input/traffic_readings.csv",
            "-input", "s3://$Bucket/input/waste_bin_readings.csv",
            "-output", "s3://$Bucket/output/waste_traffic_join"
        )
    }
)

$stepsJson = $steps | ConvertTo-Json -Depth 5 -Compress
Write-Host "2/3 Submitting 4 Hadoop Streaming steps to EMR cluster $ClusterId ..."
aws emr add-steps --cluster-id $ClusterId --steps $stepsJson

Write-Host "3/3 Submitted! Monitor progress with: aws emr list-steps --cluster-id $ClusterId"
