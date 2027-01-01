import * as tf from '@tensorflow/tfjs';

export interface PredictionResult {
    historical: { time: string; price: number }[];
    predicted: { time: string; price: number }[];
    confidence: null;
    rmse: null;
}

export class MLService {
    private static LOOKBACK = 30; // 30 days lookback
    private static FORECAST = 7;  // 7 days forecast

    static async trainAndPredict(symbol: string, history: { date: string; close: number }[]): Promise<PredictionResult> {
        const cleanHistory = (history || [])
            .filter(h => h && h.date && Number.isFinite(h.close) && h.close > 0)
            .slice()
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
            .filter((item, index, list) => index === 0 || item.date !== list[index - 1].date);

        if (cleanHistory.length < 100) {
            throw new Error(`Insufficient verified historical observations for the experimental model: ${cleanHistory.length}; at least 100 are required.`);
        }

        // 1. Preprocess Data
        const prices = cleanHistory.map(h => h.close);
        const { normalized, min, max } = this.normalize(prices);
        if (!normalized.every(Number.isFinite) || max <= min) {
            throw new Error('Historical prices do not contain enough variation for model fitting.');
        }

        // 2. Prepare Training Sets
        const { x, y } = this.createDataset(normalized, this.LOOKBACK);

        // 3. Build Model
        const model = tf.sequential();
        model.add(tf.layers.lstm({
            units: 50,
            inputShape: [this.LOOKBACK, 1],
            returnSequences: false
        }));
        model.add(tf.layers.dropout({ rate: 0.2 }));
        model.add(tf.layers.dense({ units: 1 }));

        model.compile({
            optimizer: tf.train.adam(0.01),
            loss: 'meanSquaredError'
        });

        // 4. Train Model
        const xTensor = tf.tensor3d(x.map(window => window.map(value => [value])), [x.length, this.LOOKBACK, 1]);
        const yTensor = tf.tensor2d(y.map(value => [value]), [y.length, 1]);

        await model.fit(xTensor, yTensor, {
            epochs: 20,
            batchSize: 32,
            callbacks: {
                onEpochEnd: (epoch, logs) => {
                    console.log(`Epoch ${epoch}: loss = ${logs?.loss}`);
                }
            }
        });

        // 5. Predict Future
        let lastWindow = normalized.slice(normalized.length - this.LOOKBACK);
        const predictedPrices: number[] = [];

        for (let i = 0; i < this.FORECAST; i++) {
            const input = tf.tensor3d([lastWindow.map(value => [value])], [1, this.LOOKBACK, 1]);
            const prediction = model.predict(input) as tf.Tensor;
            const predValue = (await prediction.data())[0];

            predictedPrices.push(this.denormalize(predValue, min, max));

            // Slide window
            lastWindow = [...lastWindow.slice(1), predValue];
            input.dispose();
            prediction.dispose();
        }

        // 6. Cleanup
        xTensor.dispose();
        yTensor.dispose();
        model.dispose();

        // 7. Format Results
        const lastDate = new Date(cleanHistory[cleanHistory.length - 1].date);
        const forecastDates = Array.from({ length: this.FORECAST }, (_, i) => {
            const d = new Date(lastDate);
            let steps = 0;
            while (steps < i + 1) {
                d.setDate(d.getDate() + 1);
                const weekday = d.getDay();
                if (weekday !== 0 && weekday !== 6) steps++;
            }
            return d.toISOString().split('T')[0];
        });

        return {
            historical: cleanHistory.slice(-50).map(h => ({ time: h.date, price: h.close })),
            predicted: forecastDates.map((date, i) => ({ time: date, price: predictedPrices[i] })),
            confidence: null,
            rmse: null
        };
    }

    private static normalize(data: number[]) {
        const min = Math.min(...data);
        const max = Math.max(...data);
        const normalized = data.map(v => (v - min) / (max - min));
        return { normalized, min, max };
    }

    private static denormalize(val: number, min: number, max: number) {
        return val * (max - min) + min;
    }

    private static createDataset(data: number[], lookback: number) {
        const x: number[][] = [];
        const y: number[] = [];

        for (let i = lookback; i < data.length; i++) {
            x.push(data.slice(i - lookback, i));
            y.push(data[i]);
        }

        return { x, y };
    }
}
