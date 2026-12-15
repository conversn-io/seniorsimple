'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/fe-funnels/ui/card';
import { Button } from '@/components/fe-funnels/ui/button';
import { ArrowLeft, HeartPulse, Activity, AlertTriangle, Phone } from 'lucide-react';
import CallLink from '@/components/fe-funnels/CallLink';
import { useLocale, pick } from '@/components/fe-funnels/useLocale';

const OPTIONS_EN = [
  { value: 'healthy', label: 'No major health issues', icon: HeartPulse, iconColor: 'text-fe-icon-positive' },
  { value: 'moderate', label: 'Some conditions (e.g., diabetes, high blood pressure)', icon: Activity, iconColor: 'text-fe-icon-attention' },
  { value: 'serious', label: 'Serious conditions (e.g., on oxygen, hospice, recent cancer treatment)', icon: AlertTriangle, iconColor: 'text-fe-destructive' },
];
const OPTIONS_ES = [
  { value: 'healthy', label: 'Sin problemas de salud importantes', icon: HeartPulse, iconColor: 'text-fe-icon-positive' },
  { value: 'moderate', label: 'Algunas condiciones (p. ej., diabetes, presión alta)', icon: Activity, iconColor: 'text-fe-icon-attention' },
  { value: 'serious', label: 'Condiciones graves (p. ej., oxígeno, hospicio, tratamiento reciente de cáncer)', icon: AlertTriangle, iconColor: 'text-fe-destructive' },
];

interface Props {
  value: string;
  onNext: (v: string) => void;
  onBack: () => void;
  onDQ: () => void;
}

export default function StepHealthTier({ value, onNext, onBack, onDQ }: Props) {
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
            {pick(locale, 'You May Have Fewer Options Online', 'Puede Tener Menos Opciones En Línea')}
          </CardTitle>
          <CardDescription className="text-sm text-fe-muted-foreground mt-2">
            {pick(locale, 'Please speak with a licensed agent to review what you may still qualify for.', 'Hable con un agente licenciado para revisar las opciones para las que aún puede calificar.')}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <CallLink
            placement="quiz_dq_health"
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
          {pick(locale, 'Which best describes your health?', '¿Cuál describe mejor su salud?')}
        </CardTitle>
        <CardDescription className="text-sm text-fe-muted-foreground">
          {pick(locale, 'This helps us match you with the right options.', 'Esto nos ayuda a encontrar las opciones correctas para usted.')}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {OPTIONS.map(({ value: v, label, icon: Icon, iconColor }) => (
          <Button
            key={v}
            variant={value === v ? 'default' : 'outline'}
            className="h-auto min-h-[4rem] text-lg gap-3 justify-start px-6 rounded-xl whitespace-normal text-left"
            onClick={() => { if (v === 'serious') { onDQ(); setDq(true); } else { onNext(v); } }}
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
