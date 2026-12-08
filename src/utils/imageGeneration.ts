export const IMAGE_GENERATION_MODELS = [
  'gpt-image-1.5',
  'gpt-image-2',
  'gpt-image-2.5-sunburst',
] as const;

export type ImageGenerationModel = (typeof IMAGE_GENERATION_MODELS)[number];

export function isImageGenerationModel(value: unknown): value is ImageGenerationModel {
  return typeof value === 'string' && IMAGE_GENERATION_MODELS.includes(value as ImageGenerationModel);
}