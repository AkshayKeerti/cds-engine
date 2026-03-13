'use client';

import { useEffect, useState, useCallback, use } from 'react';
import { PatientHeader } from '@/components/patient/patient-header';
import { MedicationList } from '@/components/patient/medication-list';
import { LabTrendChart } from '@/components/patient/lab-trend-chart';
import { RiskGauge } from '@/components/patient/risk-gauge';
import { InterventionCard } from '@/components/patient/intervention-card';
import { SimulationPanel } from '@/components/dashboard/simulation-panel';
import { useSimulation, NOW_HOUR } from '@/hooks/use-simulation';
import Link from 'next/link';

interface PatientData {
  id: string;
  name: string;
  age: number;
  sex: string;
  weight: number;
  unit: string;
  status: string;
  comorbidities: string[];
  baselineCreatinine: number;
  baselineGfr: number;
  fluidBalance: number;
  extracorporeal: { crrt: string; ecmo: string };
  medications: Array<{ id: string; drugName: string; drugCode: string; dose: string; route: string; frequency: string; status: string }>;
  labs: Array<{ labType: string; value: number; unit: string; timestamp: string }>;
  alerts: Array<{
    id: string;
    alertType: string;
    severity: string;
    title: string;
    mechanism: string;
    riskProjection: string;
    recommendation: string;
    drugPair: [string, string];
    riskScore: number;
    status: string;
    simulationHour: number;
  }>;
}

interface RiskData {
  interactions: Array<{
    riskScore: { score: number; severity: string; details: string };
    intervention: { why: string; risk: string; what: string };
    drugPair: { drugA: string; drugB: string };
  }>;
}

export default function PatientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [patient, setPatient] = useState<PatientData | null>(null);
  const [riskData, setRiskData] = useState<RiskData | null>(null);
  const { currentHour } = useSimulation();

  const fetchData = useCallback(async () => {
    const [patientRes, riskRes] = await Promise.all([
      fetch(`/api/patients/${id}`),
      fetch(`/api/risk?patientId=${id}`),
    ]);
    setPatient(await patientRes.json());
    setRiskData(await riskRes.json());
  }, [id]);

  useEffect(() => {
    fetchData();
  }, [fetchData, currentHour]);

  const handleAlertAction = async (alertId: string, feedback: string, status: 'dismissed' | 'confirmed') => {
    await fetch(`/api/alerts/${alertId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, clinicianFeedback: feedback }),
    });
    fetchData();
  };

  if (!patient) {
    return <div className="text-center py-16 text-muted-foreground text-sm">Loading patient data...</div>;
  }

  const contextAlerts = patient.alerts.filter((a) => a.alertType === 'context_aware' && a.status === 'active');
  const staticAlertCount = patient.alerts.filter((a) => a.alertType === 'static').length;

  // Build intervention list from live risk data (not just stored alerts)
  // This ensures intervention cards appear whenever risk is elevated, even if alert store hasn't synced
  const activeInterventions = riskData?.interactions
    ?.filter((i) => i.riskScore.severity === 'critical' || i.riskScore.severity === 'warning')
    ?.map((interaction) => {
      // Try to find a matching stored alert for the alert ID (needed for dismiss/confirm)
      const matchingAlert = contextAlerts.find(
        (a) =>
          (a.drugPair[0] === interaction.drugPair.drugA && a.drugPair[1] === interaction.drugPair.drugB) ||
          (a.drugPair[0] === interaction.drugPair.drugB && a.drugPair[1] === interaction.drugPair.drugA)
      );
      return {
        alertId: matchingAlert?.id ?? `live-${interaction.drugPair.drugA}-${interaction.drugPair.drugB}`,
        severity: interaction.riskScore.severity,
        drugPair: [interaction.drugPair.drugA, interaction.drugPair.drugB] as [string, string],
        riskScore: interaction.riskScore.score,
        why: matchingAlert?.mechanism ?? interaction.intervention.why,
        risk: interaction.intervention.risk,
        what: matchingAlert?.recommendation ?? interaction.intervention.what,
        hasStoredAlert: !!matchingAlert,
      };
    }) ?? [];

  return (
    <div className="space-y-5">
      <SimulationPanel onStepComplete={fetchData} />

      {/* Breadcrumb */}
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Link href="/" className="hover:text-foreground transition-colors">Dashboard</Link>
        <span>/</span>
        <span className="text-foreground font-medium">{patient.name}</span>
      </div>

      <PatientHeader
        name={patient.name}
        age={patient.age}
        sex={patient.sex}
        weight={patient.weight}
        unit={patient.unit}
        status={patient.status}
        comorbidities={patient.comorbidities}
        fluidBalance={patient.fluidBalance ?? 0}
        extracorporeal={patient.extracorporeal ?? { crrt: 'inactive', ecmo: 'inactive' }}
      />

      {/* Static alert noise banner */}
      {staticAlertCount > 0 && (
        <div className="flex items-center gap-3 px-4 py-2.5 bg-clinical-warn-bg border border-clinical-warn-border rounded-lg">
          <span className="text-xs font-bold text-clinical-warn vitals">{staticAlertCount}</span>
          <span className="text-xs text-muted-foreground">
            static alerts fired by traditional CDS — these would typically be overridden
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Charts & Risk */}
        <div className="lg:col-span-2 space-y-5">
          <LabTrendChart labs={patient.labs} baselineCreatinine={patient.baselineCreatinine} currentHour={currentHour} fluidBalance={patient.fluidBalance} />

          {riskData?.interactions && riskData.interactions.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider px-1 mb-2">Drug Interaction Risk</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {riskData.interactions.map((interaction, i) => (
                  <RiskGauge
                    key={i}
                    score={interaction.riskScore.score}
                    severity={interaction.riskScore.severity}
                    drugPair={[interaction.drugPair.drugA, interaction.drugPair.drugB]}
                    details={interaction.riskScore.details}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Meds & Interventions */}
        <div className="space-y-5">
          <MedicationList medications={patient.medications as any} />

          {activeInterventions.length > 0 ? (
            <div>
              <h3 className="text-xs font-semibold text-clinical-danger uppercase tracking-wider px-1 mb-2">Active Interventions</h3>
              <div className="space-y-3">
                {activeInterventions.map((item) => (
                  <InterventionCard
                    key={item.alertId}
                    alertId={item.alertId}
                    severity={item.severity}
                    drugPair={item.drugPair}
                    riskScore={item.riskScore}
                    why={item.why}
                    risk={item.risk}
                    what={item.what}
                    onDismiss={item.hasStoredAlert ? (id, fb) => handleAlertAction(id, fb, 'dismissed') : undefined}
                    onConfirm={item.hasStoredAlert ? (id, fb) => handleAlertAction(id, fb, 'confirmed') : undefined}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-clinical-safe-border rounded-lg px-4 py-6 text-center">
              <div className="w-8 h-8 rounded-full bg-clinical-safe-bg border border-clinical-safe-border flex items-center justify-center mx-auto mb-2">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.5">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
              </div>
              <p className="text-sm font-medium text-foreground">No interventions needed</p>
              <p className="text-xs text-muted-foreground mt-0.5">Organ function supports safe drug clearance</p>
            </div>
          )}

          <Link href={`/patient/${id}/handover`}>
            <div className="bg-white border border-border rounded-lg px-4 py-2.5 text-center text-xs text-muted-foreground hover:bg-muted transition-colors cursor-pointer mt-3">
              View Shift Handover Report &rarr;
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}
