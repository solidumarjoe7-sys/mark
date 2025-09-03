export interface Prediction {
  className: string;
  probability: number;
}

export enum LoadingStatus {
  LOADING_MODEL,
  REQUESTING_CAMERA,
  READY,
  ERROR,
}

export interface LoadingState {
    status: LoadingStatus;
    message: string;
}

export interface DetectionEvent {
  name: string;
  confidence: number;
  timestamp: Date;
}
