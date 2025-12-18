// src/app/components/asistencia/types.ts
export type SexoText = 'HOMBRE' | 'MUJER';

export type AsistenteRow = {
  asistente_id: number;
  
  grado: string;
  empleo: string;

  nombre: string;
  ap: string;
  am: string;

  sexo: SexoText;
  lugar: string | null;

  presente: boolean; // eventos.presente
  declino: boolean; // eventos.declino
};
