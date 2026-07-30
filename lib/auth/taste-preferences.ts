export function hasMeaningfulTastePreferences(
  selectedIds: string[] | null | undefined,
): boolean {
  return (selectedIds?.length ?? 0) > 0;
}
