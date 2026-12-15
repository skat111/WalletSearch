export function getSetupFields(config) {
  return [
    'suffix',
    'version',
    'format',
    'case',
    'device',
    ...(config.device === 'cpu' ? ['threads'] : []),
  ];
}

export function contentWidthFor(size) {
  return Math.min(Math.max(size.columns - 4, 40), 112);
}
