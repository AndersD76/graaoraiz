import { existsSync } from 'node:fs';

import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Completa o app.json com o que pode vir de variável de ambiente.
 * EAS_PROJECT_ID substitui o projectId fixado no app.json (útil para builds de teste em outra conta).
 * GOOGLE_SERVICES_JSON (variável de arquivo do EAS) ou um google-services.json nesta pasta liga o Firebase no
 * Android, que é o que entrega o push de mensagem nova; sem ele, o Android avisa por e-mail (extra.temFcm = false).
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const projectId = process.env.EAS_PROJECT_ID;
  const googleServices = process.env.GOOGLE_SERVICES_JSON || (existsSync('./google-services.json') ? './google-services.json' : undefined);
  return {
    ...config,
    name: config.name ?? 'Grão Raiz',
    slug: config.slug ?? 'grao-raiz',
    android: {
      ...config.android,
      ...(googleServices ? { googleServicesFile: googleServices } : {}),
    },
    extra: {
      ...config.extra,
      temFcm: Boolean(googleServices),
      ...(projectId ? { eas: { projectId } } : {}),
    },
  };
};
