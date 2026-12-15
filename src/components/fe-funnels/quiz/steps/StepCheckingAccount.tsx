'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/fe-funnels/ui/card';
import { Button } from '@/components/fe-funnels/ui/button';
import { ArrowLeft, CheckCircle2, XCircle, AlertTriangle, Phone } from 'lucide-react';
import CallLink from '@/components/fe-funnels/CallLink';
import { useLocale, pick } from '@/components/fe-funnels/useLocale';

const OPTIONS_EN = [
  { value: 'yes', label: 'Yes', icon: CheckCircle2, iconColor: 'text-fe-icon-positive' },
  { value: 'no', label: 'No', icon: XCircle, iconColor: 'text-fe-icon-attention' },
];
const OPTIONS_ES = [
  { value: 'yes', label: 'Sí', icon: CheckCircle2, iconColor: 'text-fe-icon-positive' },
  { value: 'no', label: 'No', icon: XCircle, iconColor: 'text-fe-icon-attention' },
];

interface Props {
  value: string;
  onNext: (v: string) => void;
  onBack: () => void;
  onDQ: () => void;
}

export default function StepCheckingAccount({ value, onNext, onBack, onDQ }: Props) {
  const [dq, setDq] = useState(false);
  const { locale } = useLocale();
  const OPTIONS = locale === 'es' ? OPTIONS_ES : OPTIONS_EN;

  if (dq) {
    return (
      <Card className="border-0 shadow-none">
        <CardHeader className="text-center pb-4">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-fe-destructive/10">
            <AlertTriangle className="h-6 w-6 text-fe-destructive" />
          </div>
          <CardTitle className="text-xl md:text-2xl">
            {pick(locale, 'An Active Checking Account Is Required', 'Se Requiere una Cuenta Corriente Activa')}
          </CardTitle>
          <CardDescription className="text-sm text-fe-muted-foreground mt-2">
            {pick(locale, 'To get started with a policy today, an active checking account is required. You can still speak with an agent about alternatives.', 'Para iniciar una póliza hoy, se requiere una cuenta corriente activa. Aún puede hablar con un agente sobre alternativas.')}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <CallLink
            placement="quiz_dq_checking"
            className="flex items-center justify-center h-14 text-base rounded-xl gap-2 w-full bg-fe-cta text-fe-cta-foreground hover:bg-fe-cta/90 font-bold transition-colors"
          >
            {(display) => (
              <>
                <Phone className="h-4 w-4" /> {pick(locale, 'Call', 'Llamar')} {display}
              </>
            )}
          </CallLink>
          <Button variant="default" className="h-14 text-base rounded-xl" onClick={() => { setDq(false); }}>
            {pick(locale, 'Go Back', 'Volver')}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-0 shadow-none">
      <CardHeader className="text-center pb-4">
        <CardTitle className="text-xl md:text-2xl">
          {pick(locale, 'Do you have an active checking account?', '¿Tiene una cuenta corriente activa?')}
        </CardTitle>
        <CardDescription className="text-sm text-fe-muted-foreground">
          {pick(locale, "Don't worry — you will not be charged", 'No se preocupe — no se le cobrará')}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {OPTIONS.map(({ value: v, label, icon: Icon, iconColor }) => (
          <Button
            key={v}
            variant={value === v ? 'default' : 'outline'}
            className="h-16 text-lg gap-3 justify-start px-6 rounded-xl"
            onClick={() => { if (v === 'no') { onDQ(); setDq(true); } else { onNext(v); } }}
          >
            <Icon className={`h-6 w-6 shrink-0 ${value === v ? '' : iconColor}`} />
            {label}
          </Button>
        ))}
        <Button variant="ghost" className="mt-2" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-1" /> {pick(locale, 'Back', 'Atrás')}
        </Button>
      </CardContent>
    </Card>
  );
}
