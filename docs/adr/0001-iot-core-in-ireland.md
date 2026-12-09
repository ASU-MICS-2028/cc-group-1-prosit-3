# ADR 0001: AWS IoT Core in Ireland, everything else in Cape Town

- **Status:** Accepted
- **Date:** 2026-12-09
- **Owner:** Mubarak (cloud)

## Context
The brief asks us to choose and justify an IoT platform (AWS IoT Core, Azure IoT Hub or Google Cloud IoT), with device authentication and encrypted transport. Our team runs on AWS in Cape Town (af-south-1), as on Prosit 1 and 2, because it is the nearest region to Accra and keeps data in Africa.

On 9 Dec 2026 we checked AWS's regional service list: **AWS IoT Core is not offered in af-south-1**, and neither is Amazon Timestream for LiveAnalytics. Kinesis Data Streams, Firehose, EMR, SageMaker, Glue, Athena and EventBridge Scheduler are.

## Decision
- **Device connection in eu-west-1 (Ireland):** AWS IoT Core, the nearest region that has it.
- **One edge gateway per pilot zone** (8 things). In the field this is a Raspberry Pi that collects a zone's LoRaWAN sensors and processes data locally before sending. For the demo it is the sensor simulator.
- **Security:** one X.509 certificate per gateway; MQTT over TLS 1.2 on port 8883. The IoT policy only lets a certificate connect as its own thing and publish to its own topic (`smartcity/gw/<thing>/telemetry`), so a stolen gateway can't impersonate another and can be revoked alone.
- **Everything that stores or processes data is in af-south-1.** An IoT rule sends each batch to a small Lambda that writes the readings to Kinesis in Cape Town. The Lambda is needed because the rule's Kinesis action only writes to a stream in its own region.
- **Storage:** Firehose writes raw readings to the S3 data lake in Cape Town, partitioned by date and hour. Live state goes to Postgres, partitioned by time. Timestream isn't in Cape Town, and Timestream for InfluxDB is costly for a student budget.
- **Offline resilience:** the gateway buffers readings when its network is down and sends them on reconnect (the simulator already does this). Kinesis keeps records for 24 hours if a consumer is down.

## Alternatives considered
- **Run everything in eu-west-1:** simpler, but data about Accra would be stored in Europe, and latency for the app is worse.
- **Our own MQTT broker (Mosquitto) on EC2 in Cape Town:** keeps everything in one region, but we would run certificate management, scaling and patching ourselves. This is the fallback if the Ireland link fails.
- **Azure IoT Hub (South Africa North):** in-continent, but a second cloud for one component.

## Consequences
- Readings pass through Ireland for well under a second before they are stored in Cape Town. For sensor data that arrives every few seconds this delay does not matter.
- There are two regions to watch in monitoring and in the cost model (IoT Core messaging and Lambda in eu-west-1 are a few cents a day at our rate).
- Germain's governance doc can state that sensor data is stored only in South Africa.
