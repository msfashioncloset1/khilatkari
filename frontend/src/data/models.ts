import rawModels from "./models_catalog.json";

export interface ModelItem {
  id: string;
  number: number;
  originalFilename: string;
  cleanStem: string;
  localFilename: string;
  localUrl: string;
  cloudinaryUrl: string;
  width: number;
  height: number;
  format: string;
}

export const MODEL_CATALOG: ModelItem[] = rawModels as ModelItem[];
