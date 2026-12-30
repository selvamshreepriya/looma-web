
import { useEffect, useState, type ChangeEvent } from 'react';
import './App.css';

const API_URL = 'https://looma-api-1.onrender.com/predict';
const HISTORY_KEY = 'looma_history';
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

type PredictionResult = {
  fabric_type: string;
  confidence: number;
  all_predictions?: Record<string, number> | unknown;
};

type HistoryItem = {
  id: number;
  fileName: string;
  fabric: string;
  confidence: number;
  date: string;
};

const loadHistory = (): HistoryItem[] => {
  try {
    const saved = localStorage.getItem(HISTORY_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
};

const saveHistory = (items: HistoryItem[]) => {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  } catch {
    // Browser storage may be unavailable.
  }
};

const fabricKnowledge: Record<string, string[]> = {
  Cotton: [
    'Highly breathable and absorbs moisture well',
    'Soft and comfortable against the skin',
    'Low stretch and limited recovery unless blended with elastane',
    'Good durability, and strong even when wet',
    'Can shrink, especially in the first washes',
    'Takes dye well, but darker shades may fade or bleed',
    'Best for daily wear, T-shirts, shirts and bedding',
  ],
  Linen: [
    'Very breathable and feels cool in hot weather',
    'Crisp at first, softens with washing',
    'Very little stretch, and wrinkles easily',
    'Very durable and strong',
    'Moderate shrinkage risk, so pre-wash it',
    'Good dye absorption, though it may fade in strong sun',
    'Best for summer wear, shirts and home textiles',
  ],
  Polyester: [
    'Less breathable and can trap heat',
    'Smooth, with softness varying by finish',
    'Some stretch and good shape recovery',
    'Very durable and resists wrinkles',
    'Low shrinkage risk',
    'Excellent colorfastness and holds color well',
    'Best for sportswear, uniforms and budget-friendly garments',
  ],
  Silk: [
    'Breathable and helps regulate temperature',
    'Very soft, smooth and luxurious',
    'Slight natural stretch, but delicate',
    'Strong for its weight, but needs gentle care',
    'Can shrink or distort if washed incorrectly',
    'Takes vivid dyes, but may fade with sun and washing',
    'Best for formal wear, scarves and premium garments',
  ],
  Wool: [
    'Breathable, insulating and good at wicking moisture',
    'Ranges from very soft to scratchy depending on the type',
    'Good elasticity and recovery',
    'Durable and resilient',
    'High shrinkage risk (felting) if machine-washed hot',
    'Holds dye well',
    'Best for winter wear, knitwear and suits',
  ],
};

const careTips: Record<string, string> = {
  Cotton:
    'Machine wash cold or warm, avoid high heat drying to limit shrinkage, and iron on medium heat.',
  Linen:
    'Wash cold or warm on a gentle cycle, air dry if possible, and iron while slightly damp.',
  Polyester:
    'Machine wash cold or warm, tumble dry on low heat, and avoid high-heat ironing.',
  Silk:
    'Hand wash cold or dry clean, use a mild detergent, and never wring or tumble dry.',
  Wool:
    'Hand wash cold or use a wool cycle, dry flat, and avoid hot water to prevent felting.',
};

const suitabilityMap: Record<string, Record<string, string>> = {
  Cotton: {
    'Daily Wear': 'Excellent',
    'Formal Wear': 'Fair',
    Sportswear: 'Fair',
    'Home Textiles': 'Excellent',
  },
  Linen: {
    'Daily Wear': 'Good',
    'Formal Wear': 'Good',
    Sportswear: 'Poor',
    'Home Textiles': 'Excellent',
  },
  Polyester: {
    'Daily Wear': 'Good',
    'Formal Wear': 'Fair',
    Sportswear: 'Excellent',
    'Home Textiles': 'Good',
  },
  Silk: {
    'Daily Wear': 'Fair',
    'Formal Wear': 'Excellent',
    Sportswear: 'Poor',
    'Home Textiles': 'Fair',
  },
  Wool: {
    'Daily Wear': 'Good',
    'Formal Wear': 'Excellent',
    Sportswear: 'Fair',
    'Home Textiles': 'Good',
  },
};

function App() {
  const [fabricDetails, setFabricDetails] = useState({
    fabricType: '',
    gsm: '',
    composition: '',
    intendedUse: '',
    color: '',
  });

  const [submitted, setSubmitted] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState('');

  const [activeNav, setActiveNav] = useState('dashboard');
  const [history, setHistory] = useState<HistoryItem[]>(loadHistory);

  useEffect(() => {
    return () => {
      if (image) {
        URL.revokeObjectURL(image);
      }
    };
  }, [image]);

  const goTo = (id: string) => {
    setActiveNav(id);
    document.getElementById(id)?.scrollIntoView({
      behavior: 'smooth',
    });
  };

  const qualityChecks = [
    'Fabric Type Identification',
    'Fiber Composition',
    'Thickness / GSM',
    'Breathability',
    'Softness / Hand Feel',
    'Stretch & Recovery',
    'Durability',
    'Shrinkage Risk',
    'Color & Wash Fastness',
    'Best Use & Value',
  ];

  const qualityScore = [
    fabricDetails.fabricType,
    fabricDetails.gsm,
    fabricDetails.composition,
    fabricDetails.intendedUse,
    fabricDetails.color,
  ].filter((value) => value.trim() !== '').length * 2;

  const updateField = (field: string, value: string) => {
    setFabricDetails((prev) => ({
      ...prev,
      [field]: value,
    }));
    setSubmitted(false);
  };

  const handleSubmit = () => {
    const { fabricType, gsm, composition, intendedUse, color } =
      fabricDetails;

    if (!fabricType || !gsm || !composition.trim() || !intendedUse || !color.trim()) {
      alert('Please fill in all five fabric details.');
      return;
    }

    const gsmValue = Number(gsm);

    if (!Number.isFinite(gsmValue) || gsmValue < 1 || gsmValue > 1000) {
      alert('Please enter a valid GSM value between 1 and 1000.');
      return;
    }

    setSubmitted(true);
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setAnalysisError('Please upload a JPG or PNG image.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setAnalysisError('Image size must be 10 MB or less.');
      e.target.value = '';
      return;
    }

    setSelectedFile(file);
    setImage(URL.createObjectURL(file));
    setPrediction(null);
    setAnalysisError('');
  };

  const handleAnalyze = async () => {
    if (!selectedFile) {
      setAnalysisError('Please upload a fabric image first.');
      return;
    }

    setAnalyzing(true);
    setAnalysisError('');
    setPrediction(null);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const response = await fetch(API_URL, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        let message = `Analysis failed. Server returned ${response.status}.`;

        try {
          const errorData = await response.json();
          if (errorData.detail) {
            message = String(errorData.detail);
          }
        } catch {
          // Keep the default error message.
        }

        throw new Error(message);
      }

      const result: PredictionResult = await response.json();

      if (
        !result.fabric_type ||
        typeof result.confidence !== 'number' ||
        !Number.isFinite(result.confidence)
      ) {
        throw new Error('The AI server returned an invalid prediction.');
      }

      const confidence =
        result.confidence <= 1
          ? result.confidence * 100
          : result.confidence;

      if (confidence < 0 || confidence > 100) {
        throw new Error('The AI server returned an invalid confidence score.');
      }

      setPrediction(result);

      const newItem: HistoryItem = {
        id: Date.now(),
        fileName: selectedFile.name,
        fabric: result.fabric_type,
        confidence,
        date: new Date().toLocaleString(),
      };

      setHistory((prev) => {
        const updated = [newItem, ...prev].slice(0, 20);
        saveHistory(updated);
        return updated;
      });
    } catch (error) {
      console.error('Fabric analysis error:', error);

      setAnalysisError(
        error instanceof TypeError
          ? 'Unable to connect to the AI server. Please check your internet connection and try again.'
          : error instanceof Error
            ? error.message
            : 'Unable to analyse the fabric. Please try again.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const clearHistory = () => {
    if (!window.confirm('Are you sure you want to clear your analysis history?')) {
      return;
    }

    setHistory([]);
    saveHistory([]);
  };

  const confidencePercentage = prediction
    ? prediction.confidence <= 1
      ? prediction.confidence * 100
      : prediction.confidence
    : 0;

  const activeFabric =
    submitted && fabricKnowledge[fabricDetails.fabricType]
      ? fabricDetails.fabricType
      : prediction?.fabric_type ?? '';

  const typicalNotes = fabricKnowledge[activeFabric];

  const getCheck = (index: number) => {
    if (index === 0) {
      if (submitted && fabricDetails.fabricType) {
        return {
          text: `${fabricDetails.fabricType} (entered by user)`,
          status: 'Provided',
        };
      }

      if (prediction) {
        return {
          text: `${prediction.fabric_type} (AI prediction, ${confidencePercentage.toFixed(0)}% confidence)`,
          status: 'AI estimate',
        };
      }

      return {
        text: 'Run AI analysis or submit fabric details',
        status: 'Not tested',
      };
    }

    if (index === 1) {
      return submitted
        ? { text: fabricDetails.composition, status: 'Provided' }
        : {
            text: 'Submit fabric details to fill this in',
            status: 'Not tested',
          };
    }

    if (index === 2) {
      return submitted
        ? { text: `${fabricDetails.gsm} GSM`, status: 'Provided' }
        : {
            text: 'Submit fabric details to fill this in',
            status: 'Not tested',
          };
    }

    if (typicalNotes) {
      return {
        text: typicalNotes[index - 3],
        status: 'Typical',
      };
    }

    return {
      text: 'Requires further analysis or testing',
      status: 'Not tested',
    };
  };

  const usingUserType =
    submitted && !!fabricKnowledge[fabricDetails.fabricType];

  const gsmNumber = Number(fabricDetails.gsm);

  const weightClass =
    !submitted || !gsmNumber
      ? ''
      : gsmNumber < 120
        ? 'lightweight'
        : gsmNumber <= 250
          ? 'medium-weight'
          : 'heavyweight';

  const suitability = submitted
    ? suitabilityMap[activeFabric]?.[fabricDetails.intendedUse]
    : undefined;

  const lowConfidence =
    prediction !== null && confidencePercentage < 60;

  const mismatch =
    submitted &&
    prediction !== null &&
    fabricDetails.fabricType !== 'Other' &&
    fabricDetails.fabricType !== prediction.fabric_type;

  return (
    <div className="app">
      <aside className="sidebar">
        <h2>LOOMA</h2>
        <p>AI FABRIC ADVISOR</p>

        <nav>
          <a
            href="#dashboard"
            className={activeNav === 'dashboard' ? 'active' : ''}
            onClick={() => goTo('dashboard')}
          >
            Dashboard
          </a>

          <a
            href="#analysis"
            className={activeNav === 'analysis' ? 'active' : ''}
            onClick={() => goTo('analysis')}
          >
            Fabric Analysis
          </a>

          <a
            href="#ten-check"
            className={activeNav === 'ten-check' ? 'active' : ''}
            onClick={() => goTo('ten-check')}
          >
            Ten-Check Evaluation
          </a>

          <a
            href="#recommendations"
            className={activeNav === 'recommendations' ? 'active' : ''}
            onClick={() => goTo('recommendations')}
          >
            Recommendations
          </a>

          <a
            href="#history"
            className={activeNav === 'history' ? 'active' : ''}
            onClick={() => goTo('history')}
          >
            Analysis History
          </a>

          <a
            href="#dashboard"
            onClick={() => goTo('dashboard')}
          >
            Profile
          </a>
        </nav>
      </aside>

      <main className="main" id="dashboard">
        <header>
          <div>
            <h1>Welcome to LOOMA 👋</h1>
            <p>Your intelligent fabric quality advisor.</p>
          </div>
          <span className="profile">My Account</span>
        </header>

        <section className="welcome">
          <h2>Discover the quality of your fabric</h2>
          <p>
            Upload a fabric image and start your fabric analysis.
          </p>
        </section>

        <section className="content" id="analysis">
          <h2>Fabric Image Upload</h2>
          <p>Select a fabric photograph to begin.</p>

          <label className="upload">
            <span>📷</span>
            <strong>Choose Fabric Image</strong>
            <small>Upload JPG or PNG (maximum 10 MB)</small>

            <input
              type="file"
              accept="image/png,image/jpeg"
              onChange={handleImageUpload}
            />
          </label>

          {image && (
            <div className="preview">
              <img src={image} alt="Uploaded fabric preview" />

              <p>Fabric image uploaded successfully!</p>

              <button
                className="submit-btn"
                onClick={handleAnalyze}
                disabled={analyzing}
              >
                {analyzing
                  ? 'Analyzing Fabric...'
                  : 'Analyze Fabric Image'}
              </button>
            </div>
          )}

          {analysisError && (
            <p className="error-message" role="alert">
              {analysisError}
            </p>
          )}

          {prediction && (
            <div className="prediction-result" aria-live="polite">
              <h2>AI Fabric Analysis Result</h2>

              <h3>Predicted Fabric: {prediction.fabric_type}</h3>

              <p>
                Model Confidence: {confidencePercentage.toFixed(2)}%
              </p>

              <p>
                This is an AI image-classification result, not
                laboratory confirmation of fabric composition.
              </p>

              {prediction.all_predictions !== undefined && (
                <details>
                  <summary>View all category predictions</summary>
                  <pre>
                    {JSON.stringify(
                      prediction.all_predictions,
                      null,
                      2
                    )}
                  </pre>
                </details>
              )}
            </div>
          )}
        </section>

        <section className="content">
          <h2>Fabric Details</h2>
          <p>Enter the available details about your fabric.</p>

          <div className="fabric-form">
            <label>
              Fabric Type
              <select
                value={fabricDetails.fabricType}
                onChange={(e) =>
                  updateField('fabricType', e.target.value)
                }
              >
                <option value="">Select fabric type</option>
                <option>Cotton</option>
                <option>Silk</option>
                <option>Polyester</option>
                <option>Linen</option>
                <option>Wool</option>
                <option>Other</option>
              </select>
            </label>

            <label>
              GSM (grams per square metre)
              <input
                type="number"
                min="1"
                max="1000"
                step="1"
                placeholder="Enter GSM"
                value={fabricDetails.gsm}
                onChange={(e) =>
                  updateField('gsm', e.target.value)
                }
              />
            </label>

            <label>
              Fiber Composition
              <input
                type="text"
                placeholder="Example: 100% Cotton"
                value={fabricDetails.composition}
                onChange={(e) =>
                  updateField('composition', e.target.value)
                }
              />
            </label>

            <label>
              Intended Use
              <select
                value={fabricDetails.intendedUse}
                onChange={(e) =>
                  updateField('intendedUse', e.target.value)
                }
              >
                <option value="">Select intended use</option>
                <option>Daily Wear</option>
                <option>Formal Wear</option>
                <option>Sportswear</option>
                <option>Home Textiles</option>
                <option>Other</option>
              </select>
            </label>

            <label>
              Fabric Color
              <input
                type="text"
                placeholder="Enter fabric color"
                value={fabricDetails.color}
                onChange={(e) =>
                  updateField('color', e.target.value)
                }
              />
            </label>
          </div>

          <button
            className="submit-btn"
            onClick={handleSubmit}
          >
            Submit Fabric Details
          </button>

          {submitted && (
            <p className="success-message">
              Your fabric details have been submitted successfully!
            </p>
          )}
        </section>

        <section className="checks" id="ten-check">
          <div className="score-card">
            <h3>Fabric Information Completeness Score</h3>

            <h1>{qualityScore}/10</h1>

            <p>
              {qualityScore === 10
                ? 'All five fabric details have been provided.'
                : `${qualityScore / 2} of 5 fabric details completed.`}
            </p>
          </div>

          <h2>Ten-Check Fabric Quality Evaluation</h2>

          <p>
            These are the ten parameters used to assess fabric quality.
          </p>

          <p className="note">
            Items marked "Typical" are general properties of the
            fabric type, not measurements of your sample.
          </p>

          <div className="check-grid">
            {qualityChecks.map((item, index) => {
              const check = getCheck(index);

              const badgeClass =
                check.status === 'Provided'
                  ? 'completed'
                  : check.status === 'Not tested'
                    ? 'pending'
                    : 'typical';

              return (
                <div className="check" key={index}>
                  <div>
                    <strong>
                      {index + 1}. {item}
                    </strong>

                    <p>{check.text}</p>
                  </div>

                  <span className={badgeClass}>
                    {check.status}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="content" id="recommendations">
          <h2>Fabric Recommendations</h2>

          {!activeFabric ? (
            <p>
              Run AI analysis or submit your fabric details to view
              recommendations.
            </p>
          ) : (
            <div className="report">
              <p>
                <strong>Fabric considered:</strong> {activeFabric}{' '}
                {usingUserType
                  ? '(entered by user)'
                  : '(AI prediction)'}
              </p>

              {lowConfidence && !usingUserType && (
                <p className="warning-message">
                  The AI confidence is relatively low (
                  {confidencePercentage.toFixed(0)}%). Please
                  independently confirm the fabric type.
                </p>
              )}

              {mismatch && (
                <p className="warning-message">
                  The AI predicted {prediction?.fabric_type}, but
                  you entered {fabricDetails.fabricType}. Your
                  entered fabric type is being used for the
                  recommendations.
                </p>
              )}

              {suitability && (
                <p>
                  <strong>
                    Suitability for {fabricDetails.intendedUse}:
                  </strong>{' '}
                  {suitability}
                </p>
              )}

              {weightClass && (
                <p>
                  <strong>Weight:</strong> {fabricDetails.gsm} GSM
                  suggests a {weightClass} fabric.
                </p>
              )}

              {typicalNotes && (
                <p>
                  <strong>Best uses:</strong> {typicalNotes[6]}
                </p>
              )}

              {careTips[activeFabric] && (
                <p>
                  <strong>Care tip:</strong> {careTips[activeFabric]}
                </p>
              )}

              <p className="note">
                These are general guidelines for the fabric type.
                Physical testing is needed to confirm the quality
                of your sample.
              </p>
            </div>
          )}
        </section>

        <section className="content" id="history">
          <h2>Analysis History</h2>

          <p>Your last analyses are saved in this browser.</p>

          {history.length === 0 ? (
            <p className="note">
              No analyses yet. Analyze a fabric image first.
            </p>
          ) : (
            <>
              {history.map((item) => (
                <div className="history-item" key={item.id}>
                  <div>
                    <strong>{item.fabric}</strong>{' '}
                    <span className="typical">
                      {item.confidence.toFixed(1)}%
                    </span>

                    <p>
                      {item.fileName} · {item.date}
                    </p>
                  </div>
                </div>
              ))}

              <button
                className="clear-btn"
                onClick={clearHistory}
              >
                Clear History
              </button>
            </>
          )}
        </section>

        <p className="note">
          Note: The information score measures form completeness,
          not actual fabric quality. AI predictions are preliminary
          and do not replace physical fabric testing.
        </p>
      </main>
    </div>
  );
}

export default App;
