const uploadBox = document.getElementById("upload-box");
const fileInput = document.getElementById("image-input");
const dishInput = document.getElementById("dish-name-input");
const generateBtn = document.getElementById("generate-btn");
const resultArea = document.getElementById("result-area");
const statusInfo = document.getElementById("status-info");
const statusError = document.getElementById("status-error");

let selectedFile = null;

function clearStatusBars() {
  statusInfo.classList.remove("visible");
  statusError.classList.remove("visible");
}

function showInfoBar(text) {
  if (text) {
    statusInfo.querySelector(".status-text").textContent = text;
  }
  statusInfo.classList.add("visible");
}

function showErrorBar(text) {
  if (text) {
    statusError.querySelector(".status-text").textContent = text;
  }
  statusError.classList.add("visible");
}

function setResultPlaceholder() {
  resultArea.innerHTML = `
    <div class="result-placeholder"></div>
  `;
}

function setResultLoading() {
  resultArea.innerHTML = `
    <div class="result-placeholder result-loading"></div>
  `;
}

function setResultImage(url) {
  resultArea.innerHTML = `
    <div class="result-image-wrapper">
      <img src="${url}" alt="生成结果" />
    </div>
  `;
}

function refreshUploadPreview() {
  if (!selectedFile) {
    uploadBox.innerHTML = `
      <div class="upload-icon">⬆</div>
      <div class="upload-text-main">点击上传图片</div>
      <div class="upload-text-sub">支持 JPG、PNG 格式</div>
    `;
    uploadBox.classList.remove("has-image");
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    uploadBox.innerHTML = `
      <div class="upload-preview">
        <img src="${reader.result}" alt="参考图片预览" />
      </div>
    `;
    uploadBox.classList.add("has-image");
  };
  reader.readAsDataURL(selectedFile);
}

uploadBox.addEventListener("click", () => {
  fileInput.click();
});

fileInput.addEventListener("change", (event) => {
  const [file] = event.target.files || [];
  if (!file) return;
  selectedFile = file;
  refreshUploadPreview();
});
// 前端只调用本地 Node 服务器提供的 /api/generate，不直接访问 LibLib
async function callLibLibWorkflow({ dishName }) {
  const response = await fetch("/api/generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ dishName }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error || `请求失败，HTTP ${response.status}`);
  }

  if (!data?.imageUrl) {
    throw new Error("生成成功但未返回图片地址。");
  }

  return data.imageUrl;
}

async function handleGenerate() {
  const dishName = dishInput.value.trim();
  clearStatusBars();
  if (!dishName) {
    showErrorBar("请输入特色菜名称后再生成。");
    return;
  }

  showInfoBar("正在生成图片，一般需要 1 分钟左右，请耐心等待。");
  setResultLoading();
  generateBtn.disabled = true;

  try {
    const imageUrl = await callLibLibWorkflow({ dishName, file: selectedFile });
    setResultImage(imageUrl);
    clearStatusBars();
  } catch (error) {
    console.error(error);
    setResultPlaceholder();
    clearStatusBars();
    showErrorBar(`生成失败：${error.message}`);
  } finally {
    generateBtn.disabled = false;
  }
}

generateBtn.addEventListener("click", () => {
  handleGenerate();
});

setResultPlaceholder();

