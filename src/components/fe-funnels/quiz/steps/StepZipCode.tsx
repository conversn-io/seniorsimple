'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/fe-funnels/ui/card';
import { Button } from '@/components/fe-funnels/ui/button';
import { Input } from '@/components/fe-funnels/ui/input';
import { Label } from '@/components/fe-funnels/ui/label';
import { ArrowLeft } from 'lucide-react';
import { useLocale, pick } from '@/components/fe-funnels/useLocale';

interface Props {
  value: string;
  onNext: (v: string) => void;
  onBack: () => void;
}

export default function StepZipCode({ value, onNext, onBack }: Props) {
  const [zip, setZip] = useState(value);
  const [error, setError] = useState('');
  const { locale } = useLocale();

  const handleSubmit = () => {
    const clean = zip.replace(/\D/g, '');
    if (clean.length !== 5) {
      setError(pick(locale, 'Enter a valid 5-digit zip code', 'Ingrese un código postal válido de 5 dígitos'));
      return;
    }
    setError('');
    onNext(clean);
  };

  return (
    <Card className="border-0 shadow-none">
      <CardHeader className="text-center pb-4">
        <CardTitle className="text-xl md:text-2xl">{pick(locale, "What's your zip code?", '¿Cuál es su código postal?')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="zipCode">{pick(locale, 'Zip Code', 'Código Postal')}</Label>
          <Input
            id="zipCode"
            inputMode="numeric"
            maxLength={5}
            value={zip}
            onChange={(e) => setZip(e.target.value.replace(/\D/g, ''))}
            placeholder="e.g. 90210"
            className="h-14 text-lg rounded-xl text-center tracking-widest"
          />
          {error && <p className="text-sm text-fe-destructive">{error}</p>}
        </div>

        <Button variant="cta" className="w-full h-16 text-lg rounded-xl" onClick={handleSubmit}>
          {pick(locale, 'See My Options', 'Ver Mis Opciones')}
        </Button>

        <Button variant="ghost" className="w-full" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-1" /> {pick(locale, 'Back', 'Atrás')}
        </Button>
      </CardContent>
    </Card>
  );
}
