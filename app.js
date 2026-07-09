const data = {
  male: {
    label: "남학생",
    stress: 0.329,
    depression: 0.217,
  },
  female: {
    label: "여학생",
    stress: 0.503,
    depression: 0.299,
  },
};

const eventLabels = {
  stress: "스트레스 인지",
  depression: "우울감 경험",
  union: "스트레스 또는 우울감",
  both: "스트레스와 우울감 동시 경험",
};

const form = document.querySelector("#sim-form");
const genderSelect = document.querySelector("#gender");
const eventSelect = document.querySelector("#event");
const sampleSizeSelect = document.querySelector("#sample-size");
const runsSelect = document.querySelector("#runs");
const theoryRate = document.querySelector("#theory-rate");
const simulationRate = document.querySelector("#simulation-rate");
const errorRate = document.querySelector("#error-rate");
const summaryText = document.querySelector("#summary-text");
const ciText = document.querySelector("#ci-text");
const ciWidth = document.querySelector("#ci-width");
const sampleChart = document.querySelector("#sample-chart");
const bellLine = document.querySelector("#bell-line");
const bellFill = document.querySelector("#bell-fill");
const ciLeft = document.querySelector("#ci-left");
const ciRight = document.querySelector("#ci-right");

function getEventProbability(group, eventName) {
  const stress = group.stress;
  const depression = group.depression;

  if (eventName === "stress") return stress;
  if (eventName === "depression") return depression;
  if (eventName === "both") return stress * depression;

  return stress + depression - stress * depression;
}

function formatProbability(value, digits = 3) {
  return value.toFixed(digits);
}

function formatDifference(value, digits = 3) {
  return value.toFixed(digits);
}

function simulateOnce(probability, sampleSize) {
  let count = 0;

  for (let i = 0; i < sampleSize; i += 1) {
    if (Math.random() < probability) count += 1;
  }

  return count / sampleSize;
}

function runSimulation(probability, sampleSize, runs) {
  const results = [];

  for (let i = 0; i < runs; i += 1) {
    results.push(simulateOnce(probability, sampleSize));
  }

  const average = results.reduce((sum, value) => sum + value, 0) / runs;
  const averageError =
    results.reduce((sum, value) => sum + Math.abs(value - probability), 0) / runs;
  const variance =
    results.reduce((sum, value) => sum + (value - average) ** 2, 0) /
    Math.max(1, runs - 1);

  return {
    average,
    averageError,
    standardDeviation: Math.sqrt(variance),
    last: results[results.length - 1],
  };
}

function confidenceInterval(probability, sampleSize) {
  const standardError = Math.sqrt((probability * (1 - probability)) / sampleSize);
  const margin = 1.96 * standardError;

  return {
    lower: Math.max(0, probability - margin),
    upper: Math.min(1, probability + margin),
    margin,
    width: margin * 2,
  };
}

function renderBellCurve(probability, sampleSize) {
  const xMin = -4;
  const xMax = 4;
  const xToSvg = (x) => 24 + ((x - xMin) / (xMax - xMin)) * 312;
  const yToSvg = (density) => 132 - density * 102;
  const points = [];

  for (let i = 0; i <= 120; i += 1) {
    const x = xMin + ((xMax - xMin) * i) / 120;
    const density = Math.exp(-(x ** 2) / 2);
    points.push([xToSvg(x), yToSvg(density)]);
  }

  const linePath = points
    .map(([x, y], index) => `${index === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`)
    .join(" ");
  const referenceMargin = 1.96 * Math.sqrt((probability * (1 - probability)) / 100);
  const currentMargin = 1.96 * Math.sqrt((probability * (1 - probability)) / sampleSize);
  const ciDistance = Math.max(0.16, Math.min(1.96, 1.96 * (currentMargin / referenceMargin)));
  const left = xToSvg(-ciDistance);
  const right = xToSvg(ciDistance);
  const shadedPoints = points.filter(([x]) => x >= left && x <= right);
  const fillPath = `${shadedPoints
    .map(([x, y], index) => `${index === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`)
    .join(" ")} L ${right.toFixed(2)} 132 L ${left.toFixed(2)} 132 Z`;

  bellLine.setAttribute("d", linePath);
  bellFill.setAttribute("d", fillPath);
  ciLeft.setAttribute("x1", left);
  ciLeft.setAttribute("x2", left);
  ciRight.setAttribute("x1", right);
  ciRight.setAttribute("x2", right);
}

function renderSampleChart(probability, eventName, genderLabel) {
  const sampleSizes = [100, 1000, 10000, 50000];
  const rows = sampleSizes.map((size) => {
    const result = runSimulation(probability, size, 80);
    return {
      size,
      error: result.averageError,
    };
  });

  const maxError = Math.max(...rows.map((row) => row.error), 0.001);

  sampleChart.innerHTML = rows
    .map((row) => {
      const width = Math.max(2, (row.error / maxError) * 100);
      return `
        <div class="chart-row">
          <div class="chart-label">${row.size.toLocaleString()}명</div>
          <div class="chart-track" title="${genderLabel} ${eventLabels[eventName]} 평균 오차">
            <div class="chart-fill" style="width: ${width}%"></div>
          </div>
          <div class="chart-value">${formatDifference(row.error)}</div>
        </div>
      `;
    })
    .join("");
}

function updateTheoryOnly() {
  const gender = data[genderSelect.value];
  const eventName = eventSelect.value;
  const sampleSize = Number(sampleSizeSelect.value);
  const probability = getEventProbability(gender, eventName);
  const ci = confidenceInterval(probability, sampleSize);

  theoryRate.textContent = formatProbability(probability);
  ciText.textContent = `${sampleSize.toLocaleString()}명 기준 95% 신뢰구간은 ${formatProbability(
    ci.lower,
  )} ~ ${formatProbability(ci.upper)}입니다. 폭은 ${formatDifference(ci.width)}입니다.`;
  ciWidth.textContent = formatDifference(ci.width);
  renderBellCurve(probability, sampleSize);
  renderSampleChart(probability, eventName, gender.label);
}

function handleSubmit(event) {
  event.preventDefault();

  const gender = data[genderSelect.value];
  const eventName = eventSelect.value;
  const sampleSize = Number(sampleSizeSelect.value);
  const runs = Number(runsSelect.value);
  const probability = getEventProbability(gender, eventName);
  const result = runSimulation(probability, sampleSize, runs);
  const ci = confidenceInterval(probability, sampleSize);

  theoryRate.textContent = formatProbability(probability);
  simulationRate.textContent = formatProbability(result.average);
  errorRate.textContent = formatDifference(result.averageError);
  summaryText.textContent = `${gender.label}의 '${eventLabels[eventName]}' 확률을 ${formatProbability(
    probability,
  )}로 두고 ${sampleSize.toLocaleString()}명 표본을 ${runs.toLocaleString()}회 생성했습니다. 평균 오차가 작을수록 시뮬레이션 결과가 실제 자료값에 가까운 것입니다.`;
  ciText.textContent = `${sampleSize.toLocaleString()}명 기준 95% 신뢰구간은 ${formatProbability(
    ci.lower,
  )} ~ ${formatProbability(ci.upper)}입니다. 표본 수가 커질수록 이 구간이 좁아집니다.`;
  ciWidth.textContent = formatDifference(ci.width);
  renderBellCurve(probability, sampleSize);
  renderSampleChart(probability, eventName, gender.label);
}

form.addEventListener("submit", handleSubmit);
[genderSelect, eventSelect, sampleSizeSelect].forEach((control) => {
  control.addEventListener("change", updateTheoryOnly);
});

updateTheoryOnly();
