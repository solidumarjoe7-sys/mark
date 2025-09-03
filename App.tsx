import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { Prediction, DetectionEvent, LoadingState } from './types';
import { LoadingStatus } from './types';
import Header from './components/Header';
import LiveFeed from './components/LiveFeed';
import DetectionLog from './components/DetectionLog';
import Controls from './components/Controls';
import ConfidenceScores from './components/ConfidenceScores';


// Declare the 'tmImage' global variable
declare var tmImage: any;

const MODEL_URL = "https://teachablemachine.withgoogle.com/models/j5YjXMbdV/model.json";
const METADATA_URL = "https://teachablemachine.withgoogle.com/models/j5YjXMbdV/metadata.json";

const App: React.FC = () => {
    const [loadingState, setLoadingState] = useState<LoadingState>({ status: LoadingStatus.LOADING_MODEL, message: 'Initializing AI Model...' });
    const [predictions, setPredictions] = useState<Prediction[]>([]);
    const [detectionLog, setDetectionLog] = useState<DetectionEvent[]>([]);
    const [confidenceThreshold, setConfidenceThreshold] = useState<number>(70);

    const videoRef = useRef<HTMLVideoElement | null>(null);
    const modelRef = useRef<any | null>(null);
    const animationFrameId = useRef<number | null>(null);
    const lastLoggedPrediction = useRef<string | null>(null);
    const lastLoggedTime = useRef<number>(0);

    const modelId = MODEL_URL.split('/')[4];


    const init = async () => {
        try {
            setLoadingState({ status: LoadingStatus.LOADING_MODEL, message: 'Initializing AI Model...' });
            modelRef.current = await tmImage.load(MODEL_URL, METADATA_URL);

            setLoadingState({ status: LoadingStatus.REQUESTING_CAMERA, message: 'Requesting Camera Access...' });
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'environment' }
            });

            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                videoRef.current.addEventListener('loadeddata', () => {
                    setLoadingState({ status: LoadingStatus.READY, message: 'Ready' });
                    predictLoop();
                });
            }
        } catch (error: any) {
            console.error("Initialization error:", error);
            if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
                 setLoadingState({ status: LoadingStatus.ERROR, message: 'Camera access denied. Please allow camera access in settings.' });
            } else {
                 setLoadingState({ status: LoadingStatus.ERROR, message: 'An unexpected error occurred. Please refresh.' });
            }
        }
    };

    const predictLoop = async () => {
        if (modelRef.current && videoRef.current && videoRef.current.readyState >= 3) {
            const newPredictions = await modelRef.current.predict(videoRef.current);
            setPredictions(newPredictions);
            animationFrameId.current = requestAnimationFrame(predictLoop);
        }
    };

    const handleClearLog = useCallback(() => {
        setDetectionLog([]);
    }, []);

    useEffect(() => {
        init();
        return () => {
            if (animationFrameId.current) {
                cancelAnimationFrame(animationFrameId.current);
            }
            if (videoRef.current && videoRef.current.srcObject) {
                const stream = videoRef.current.srcObject as MediaStream;
                stream.getTracks().forEach(track => track.stop());
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const highestPrediction = predictions.length > 0 ? predictions.reduce((prev, current) => (prev.probability > current.probability) ? prev : current) : null;

        if (highestPrediction && (highestPrediction.probability * 100) > confidenceThreshold) {
            const now = Date.now();
            // Log if it's a new object or if 3 seconds have passed since the last log of the same object
            if (highestPrediction.className !== lastLoggedPrediction.current || now - lastLoggedTime.current > 3000) {
                 setDetectionLog(prevLog => [
                    {
                        name: highestPrediction.className,
                        confidence: highestPrediction.probability,
                        timestamp: new Date(),
                    },
                    ...prevLog
                ].slice(0, 50)); // Keep the log to a max of 50 entries
                lastLoggedPrediction.current = highestPrediction.className;
                lastLoggedTime.current = now;
            }
        } else {
            lastLoggedPrediction.current = null; // Reset if confidence drops
        }
    }, [predictions, confidenceThreshold]);


    return (
        <div className="min-h-screen bg-[#121212] text-gray-200 font-sans flex flex-col">
            <Header modelId={modelId} />

            <main className="flex-grow p-4 grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Main Content: Left and Middle Columns */}
                <div className="lg:col-span-2 flex flex-col gap-4">
                    <LiveFeed
                        videoRef={videoRef}
                        predictions={predictions}
                        loadingState={loadingState}
                        confidenceThreshold={confidenceThreshold / 100}
                    />
                    <Controls
                        confidenceThreshold={confidenceThreshold}
                        onConfidenceChange={setConfidenceThreshold}
                        onClearLog={handleClearLog}
                    />
                </div>

                {/* Sidebar: Right Column */}
                <div className="lg:col-span-1 flex flex-col gap-4">
                    <DetectionLog detectionLog={detectionLog} />
                    <ConfidenceScores predictions={predictions} />
                </div>
            </main>
        </div>
    );
};

export default App;
