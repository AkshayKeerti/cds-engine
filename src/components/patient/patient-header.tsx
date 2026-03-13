'use client';

import { cn } from '@/lib/utils';
import { AlertTriangle } from 'lucide-react';

interface Props {
  name: string;
  age: number;
  sex: string;
  weight: number;
  unit: string;
  status: string;
  comorbidities: string[];
  fluidBalance: number;
  extracorporeal: { crrt: string; ecmo: string };
}

export function PatientHeader({ name, age, sex, weight, unit, status, comorbidities, fluidBalance, extracorporeal }: Props) {
  const fluidWarning = fluidBalance > 3.0;

  return (
    <div className="bg-white border border-border rounded-lg px-5 py-4">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold text-foreground">{name}</h1>
            <span className={cn(
              'text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border',
              status === 'critical'
                ? 'text-clinical-danger bg-clinical-danger-bg border-clinical-danger-border'
                : 'text-muted-foreground bg-muted border-border'
            )}>
              {status}
            </span>
          </div>
          <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
            <span>{age}y {sex === 'M' ? 'Male' : 'Female'}</span>
            <span className="text-border">|</span>
            <span>{weight} kg</span>
            <span className="text-border">|</span>
            <span>{unit}</span>
          </div>
          <div className="flex items-center gap-1.5 mt-2 flex-wrap">
            {comorbidities.map((c) => (
              <span key={c} className="text-[11px] text-muted-foreground bg-muted px-2 py-0.5 rounded border border-border">
                {c}
              </span>
            ))}
            <span className={cn(
              'text-[11px] font-semibold px-2 py-0.5 rounded border',
              extracorporeal.crrt === 'active'
                ? 'text-purple-700 bg-purple-50 border-purple-300'
                : 'text-indigo-600 bg-indigo-50 border-indigo-200'
            )}>
              CRRT: {extracorporeal.crrt === 'active' ? 'Active' : 'Inactive'}
            </span>
            <span className={cn(
              'text-[11px] font-semibold px-2 py-0.5 rounded border',
              extracorporeal.ecmo === 'active'
                ? 'text-purple-700 bg-purple-50 border-purple-300'
                : 'text-indigo-600 bg-indigo-50 border-indigo-200'
            )}>
              ECMO: {extracorporeal.ecmo === 'active' ? 'Active' : 'Inactive'}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 text-right">
          {fluidWarning && (
            <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0" />
          )}
          <div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Net Fluid Balance</div>
            <div className={cn(
              'text-lg font-bold vitals',
              fluidWarning ? 'text-amber-600' : 'text-foreground'
            )}>
              {fluidBalance > 0 ? '+' : ''}{fluidBalance.toFixed(1)}<span className="text-xs font-normal text-muted-foreground ml-0.5">L</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
