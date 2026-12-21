export type LangCode = 'eng' | 'teo' | 'nyn' | 'swa';

export interface LanguageOption {
  code: LangCode;
  name: string;
  defaultVoice: string;
}

export const LANGUAGES: LanguageOption[] = [
  { code: 'eng', name: 'English', defaultVoice: 'Grace' },
  { code: 'teo', name: 'Ateso', defaultVoice: 'Apio' },
  { code: 'nyn', name: 'Runyankole', defaultVoice: 'Grace' },
  { code: 'swa', name: 'Kiswahili', defaultVoice: 'Rehema' },
];
