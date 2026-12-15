# Credit Card Fraud Detection

**An interactive educational dashboard for exploring machine-learning-based transaction risk scoring.**

Repository: [vanampavan/Credit-Card-Fraud-Detection](https://github.com/vanampavan/Credit-Card-Fraud-Detection)
Important: This project uses synthetic, generated transaction data. It is a learning/demo tool only—not a production fraud-detection service and not suitable for real financial decisions.

Overview
The application lets users explore a small fraud-classification experiment. It includes a dashboard for examining generated transactions, adjusting the score threshold used to flag transactions for review, inspecting evaluation metrics, trying a sample transaction, downloading the generated dataset as CSV, and training another model with a different random seed.
The Python model generates 1,000 synthetic transaction records for each seed. It creates a stratified train/test split (80%/20%) and fits a scikit-learn Logistic Regression model in a pipeline with StandardScaler.
Features
- Model overview dashboard with dataset and train/test information.
- Synthetic transaction data generated with a reproducible random seed.
- Fraud-risk scoring using Logistic Regression.
- Adjustable decision threshold to explore the trade-off between flagging more transactions and missing fraud examples.
- Evaluation metrics: accuracy, precision, recall, F1 score, ROC-AUC, and confusion-matrix counts are supported by the model/evaluation code.
- Transaction explorer with search, filtering, sorting, and pagination.
- Single-transaction demo that scores a sample using transaction attributes.
- CSV export of the generated observations.
- Retraining experiment using a new seed.
Technology Stack
Frontend
- React
- TypeScript
- Vite
- Tailwind CSS
- Recharts (charts)
- Lucide React (icons)
- TanStack Query / generated API client
Backend
- Node.js
- TypeScript
- Express
- Zod-based request/response validation
- Python subprocess integration
Machine Learning
- Python
- NumPy
- scikit-learn
- Logistic Regression
- StandardScaler
- Train/test split and classification evaluation metrics
How the model works
The Python model creates simulated transaction attributes, including:
- Transaction amount
- Hour of transaction
- Distance from typical activity (kilometres)
- Number of recent transactions
- International transaction flag
- New merchant flag
The feature pipeline transforms some numeric variables with log1p, creates indicators for transactions during very early hours and high transaction amounts, and includes an interaction between international transactions and new merchants. A StandardScaler and class-weighted LogisticRegression model are then fitted on the training split.
The model outputs a score between 0 and 1. The dashboard compares this score with the selected threshold:
- Review: score is greater than or equal to the threshold.
- Clear: score is below the threshold.
These are demo labels based on generated data and the chosen threshold. They do not establish that a real card transaction is fraudulent or legitimate.
Project Structure
The repository is a pnpm workspace. Key parts include:
Credit-Card-Fraud-Detection/
├── artifacts/
│   ├── api-server/
│   │   └── src/
│   │       ├── ml/
│   │       │   └── fraud_model.py
│   │       └── routes/
│   │           └── fraud.ts
│   └── fraud-detection/
│       └── src/
│           └── App.tsx
├── lib/
├── scripts/
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
├── pyproject.toml
└── README.md
- artifacts/fraud-detection/src/App.tsx: React dashboard and user interactions.
- artifacts/api-server/src/routes/fraud.ts: API routes for loading the lab, retraining, and predictions.
- artifacts/api-server/src/ml/fraud_model.py: synthetic data generation, model training, scoring, and metric calculation.
- package.json and pnpm-workspace.yaml: workspace scripts and package management.
Requirements
- Node.js compatible with the versions used by the workspace
- pnpm
- Python 3
- Python packages: numpy and scikit-learn
The repository uses workspace/catalog dependency definitions, so use pnpm rather than npm to install JavaScript dependencies.
Run Locally
1. Clone the repository
git clone https://github.com/vanampavan/Credit-Card-Fraud-Detection.git
cd Credit-Card-Fraud-Detection
2. Install workspace dependencies
pnpm install
3. Install Python dependencies
The repository includes a pyproject.toml for Python tooling. Ensure NumPy and scikit-learn are available in the Python environment that the API server will use.
Example using a virtual environment:
python -m venv .venv
Activate it, then install the model dependencies:
Windows PowerShell
.\.venv\Scripts\Activate.ps1
python -m pip install numpy scikit-learn
macOS/Linux
source .venv/bin/activate
python -m pip install numpy scikit-learn
If the API server cannot find Python automatically, set PYTHON_EXECUTABLE to the Python executable path before starting the server.
4. Start the application
The frontend package is located in artifacts/fraud-detection and exposes a Vite development script:
pnpm --dir artifacts/fraud-detection dev
The dashboard also needs the API server running. In a separate terminal, use the API server's package scripts/run configuration from artifacts/api-server. The model routes call fraud_model.py through Python, so verify Python dependencies are installed in the same environment.
The repository is structured as a Replit/pnpm workspace. If running outside that environment, confirm workspace package links and API base URL configuration match your local setup.

API Capabilities
The API routes implemented in the project are:
Method	Route	Purpose
GET	/api/fraud/lab	Generate model results and synthetic observations for the selected/default seed
POST	/api/fraud/lab	Train a new synthetic lab with a supplied seed
POST	/api/fraud/predict	Score one transaction's supplied attributes


Requests are validated with Zod schemas. Exact route prefixing is determined by the server's router mounting configuration.
Evaluation Metrics
The model code calculates:
- Accuracy: proportion of predictions that match the generated labels.
- Precision: proportion of flagged transactions that are positive in the synthetic labels.
- Recall: proportion of synthetic positive examples that are flagged.
- F1 score: harmonic mean of precision and recall.
- ROC-AUC: ranking performance across thresholds.
- Confusion matrix: true positives, false positives, true negatives, and false negatives.
Fraud datasets are often highly imbalanced, so accuracy alone can be misleading. Use precision, recall, F1, ROC-AUC, and the confusion matrix together when learning about classification thresholds.
Limitations
- The data is synthetic and generated by rules in the code, not collected real card activity.
- The model learns patterns from those simulation rules; results do not demonstrate production fraud-detection effectiveness.
- A risk score is not proof of fraud.
- False positives can inconvenience legitimate customers; false negatives can miss fraud.
- The sample project is not designed or validated for real financial, compliance, or operational decisions.
- No real payment-card information should be entered into the demo.
Future Improvements
- Add tests for data generation, model scoring, and API validation.
- Add dataset versioning and reproducible experiment reports.
- Compare Logistic Regression with other baseline classifiers.
- Add threshold comparison plots and precision-recall curves.
- Document deployment steps and environment configuration for non-Replit hosting.
- For any real-world use, obtain appropriate lawful data, review privacy/security requirements, evaluate model drift, and conduct rigorous independent validation.
Author
Vanam Pavan Kumar
B.Tech student — Computer Science and Engineering (AI & ML)
- GitHub: @vanampavan
- Repository: Credit-Card-Fraud-Detection
License
The repository metadata indicates an MIT license. Confirm the license file is present and applies to all third-party assets and dependencies bef
ore redistributing.

## Deployment

This repository is deployed on Render as a Docker web service. The root `Dockerfile` installs Python model dependencies, builds the React/Vite frontend and Express API, and serves both from one origin.

- Live demo: https://credit-card-fraud-detection-afbq.onrender.com
- API health endpoint: `/api/healthz`
- Runtime: Node.js + Python + scikit-learn

## Safety notice

The dashboard uses generated synthetic transactions only. Do not enter real card numbers, bank details, or customer data. It is a portfolio/learning demonstration, not a production fraud-screening service.
