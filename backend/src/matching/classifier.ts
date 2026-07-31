export class LogisticRegressionClassifier {
  public weights: number[];
  public bias: number;

  // Defaults that approximate the rule-based weights:
  // Features: [NameSimilarity, EmailEquality, DomainEquality, PhoneEquality, CompanyEquality]
  constructor(weights: number[] = [2.0, 2.5, 0.8, 1.8, 1.8], bias: number = -2.5) {
    this.weights = weights;
    this.bias = bias;
  }

  private sigmoid(z: number): number {
    return 1 / (1 + Math.exp(-z));
  }

  public predict(features: number[]): number {
    if (features.length !== this.weights.length) {
      throw new Error(`Feature dimension mismatch: expected ${this.weights.length}, got ${features.length}`);
    }
    let z = this.bias;
    for (let i = 0; i < features.length; i++) {
      z += features[i] * this.weights[i];
    }
    return this.sigmoid(z);
  }

  public train(X: number[][], y: number[], epochs = 1000, lr = 0.1): { accuracy: number } {
    const m = X.length;
    const n = this.weights.length;
    if (m === 0) return { accuracy: 1.0 };

    // Reset weights to small random values or keep current weights?
    // Resetting is standard to ensure clean training
    this.weights = Array.from({ length: n }, () => Math.random() - 0.5);
    this.bias = 0;

    for (let epoch = 0; epoch < epochs; epoch++) {
      const dw = new Array(n).fill(0);
      let db = 0;

      for (let i = 0; i < m; i++) {
        const pred = this.predict(X[i]);
        const error = pred - y[i];

        for (let j = 0; j < n; j++) {
          dw[j] += error * X[i][j];
        }
        db += error;
      }

      for (let j = 0; j < n; j++) {
        this.weights[j] -= (lr * dw[j]) / m;
      }
      this.bias -= (lr * db) / m;
    }

    // Calculate training accuracy
    let correct = 0;
    for (let i = 0; i < m; i++) {
      const pred = this.predict(X[i]) >= 0.5 ? 1 : 0;
      if (pred === y[i]) correct++;
    }

    return { accuracy: correct / m };
  }

  public serialize(): string {
    return JSON.stringify({
      weights: this.weights,
      bias: this.bias,
    });
  }

  public deserialize(jsonStr: string): void {
    const data = JSON.parse(jsonStr);
    if (Array.isArray(data.weights) && typeof data.bias === "number") {
      this.weights = data.weights;
      this.bias = data.bias;
    }
  }
}
