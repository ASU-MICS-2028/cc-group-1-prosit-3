import React from 'react';
import { BarChart3, Car, Droplets, ListChecks, Package, Trash2, Wind, Zap } from 'lucide-react';
import { CitizenPage, Row } from '@smartcity/design';

/** Every city service a resident can open, one line each (cards in two or three columns on laptops). The details live on each service's own page. */
export function Services(): React.ReactElement {
  return (
    <CitizenPage title="Services" flow="single">
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:gap-4 xl:grid-cols-3 lg:[&>*]:rounded-[20px] lg:[&>*]:border lg:[&>*]:border-line lg:[&>*]:p-4">
        <Row icon={Trash2} title="My bin and plan" sub="Pickup day, payments by MoMo, overflow reports" to="/borlapass" />
        <Row icon={Car} title="Roads and getting there" sub="Live roads and when to leave" to="/accramove" />
        <Row icon={Zap} title="My power line" sub="Outages and advisories for your area" to="/myfeeder" />
        <Row icon={Wind} title="Air and weather" sub="When the air is cleanest today" to="/citizen/air" />
        <Row icon={ListChecks} title="My reports" sub="Problems you reported and where they are" to="/citizen/reports" />
        <Row icon={Package} title="Book a bulk pickup" sub="Furniture and building waste" to="/borlapass/pay" />
        <Row icon={Droplets} title="Water supply times" sub="Planned water cuts near you" to="/citizen/notifications" />
        <Row icon={BarChart3} title="City open data" sub="How Accra is doing on SDG 11" to="/opendata" />
      </div>
    </CitizenPage>
  );
}
