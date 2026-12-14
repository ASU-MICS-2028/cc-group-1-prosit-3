import React from 'react';
import { BarChart3, Car, Droplets, ListChecks, Package, Trash2, Wind, Zap } from 'lucide-react';
import { CitizenPage, Row, useLang } from '@smartcity/design';

/** Every city service a resident can open, one line each (cards in two or three columns on laptops). The details live on each service's own page. */
export function Services(): React.ReactElement {
  const { t } = useLang();
  return (
    <CitizenPage title={t('Services')} flow="single">
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:gap-4 xl:grid-cols-3 lg:[&>*]:rounded-[20px] lg:[&>*]:border lg:[&>*]:border-line lg:[&>*]:p-4">
        <Row icon={Trash2} title={t('My bin and plan')} sub={t('Pickup day, payments by MoMo, overflow reports')} to="/borlapass" />
        <Row icon={Car} title={t('Roads and getting there')} sub={t('Live roads and when to leave')} to="/accramove" />
        <Row icon={Zap} title={t('My power line')} sub={t('Outages and advisories for your area')} to="/myfeeder" />
        <Row icon={Wind} title={t('Air and weather')} sub={t('When the air is cleanest today')} to="/citizen/air" />
        <Row icon={ListChecks} title={t('My reports')} sub={t('Problems you reported and where they are')} to="/citizen/reports" />
        <Row icon={Package} title={t('Book a bulk pickup')} sub={t('Furniture and building waste')} to="/borlapass/pay" />
        <Row icon={Droplets} title={t('Water supply times')} sub={t('Planned water cuts near you')} to="/citizen/notifications" />
        <Row icon={BarChart3} title={t('City open data')} sub={t('How Accra is doing on SDG 11')} to="/opendata" />
      </div>
    </CitizenPage>
  );
}
