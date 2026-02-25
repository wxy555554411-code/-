const express = require("express");
const path = require("path");
const crypto = require("crypto");

// 如果你运行的是 Node 18+，全局已经有 fetch；否则需要另外安装 node-fetch

const app = express();
const PORT = 3000;

// LibLib 基础配置（域名固定，AK/SK 走环境变量）
const LIB_BASE_URL = "https://openapi.liblibai.cloud";
const ACCESS_KEY = process.env.LIBLIB_ACCESS_KEY;
const SECRET_KEY = process.env.LIBLIB_SECRET_KEY;

// 根据文档生成签名并拼接到 URL 查询参数
function buildSignedUrl(uriPath) {
  const timestamp = Date.now().toString();
  const signatureNonce = crypto.randomBytes(8).toString("hex");
  const content = `${uriPath}&${timestamp}&${signatureNonce}`;

  const hmac = crypto.createHmac("sha1", SECRET_KEY);
  hmac.update(content);
  const digest = hmac.digest();

  // URL safe base64, 去掉结尾的 '='
  let signature = digest
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  const search = new URLSearchParams({
    AccessKey: ACCESS_KEY,
    Signature: signature,
    Timestamp: timestamp,
    SignatureNonce: signatureNonce,
  });

  return `${LIB_BASE_URL}${uriPath}?${search.toString()}`;
}

// 静态资源目录（当前项目根目录）
const staticRoot = path.join(__dirname);

app.use(express.json({ limit: "2mb" }));
app.use(express.static(staticRoot));

// 本地代理接口：前端只调用这个地址
app.post("/api/generate", async (req, res) => {
  try {
    const { dishName } = req.body || {};
    if (!dishName || typeof dishName !== "string") {
      return res.status(400).json({ error: "dishName is required" });
    }

    const templateUuid = "4df2efa0f18d46dc9758803e478eb51c";
    const workflowUuid = "0001e8a0c624433f82696745fd2df4ef";

    const body = {
      templateUuid,
      generateParams: {
        "146": {
          class_type: "DeepseekDualPromptComposer",
          inputs: {
            prompt_topic: dishName,
          },
        },
        workflowUuid,
      },
    };

    // 第一步：提交生图任务（签名挂在查询参数上）
    const appUrl = buildSignedUrl("/api/generate/comfyui/app");
    const appResponse = await fetch(appUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
    });

    const appText = await appResponse.text();

    if (!appResponse.ok) {
      return res
        .status(appResponse.status || 500)
        .json({ error: "LibLib 请求失败", detail: appText });
    }

    let data;
    try {
      data = JSON.parse(appText);
    } catch (e) {
      return res.status(500).json({ error: "解析 LibLib 返回失败", detail: appText });
    }

    // 打印原始返回，方便在终端查看结构
    console.log("LibLib app response:", JSON.stringify(data, null, 2));

    // 有些工作流可能直接返回图片
    const directImageUrl =
      data?.data?.imageUrl ||
      data?.data?.images?.[0]?.imageUrl ||
      data?.imageUrl ||
      data?.images?.[0]?.imageUrl;

    if (directImageUrl) {
      return res.json({ imageUrl: directImageUrl });
    }

    const generateUuid = data?.data?.generateUuid || data?.generateUuid;

    if (!generateUuid) {
      return res
        .status(500)
        .json({ error: "未找到图片地址或任务 ID，请检查工作流返回", raw: data });
    }

    // 第二步：轮询查询任务状态，最多等待约 60 秒
    const maxAttempts = 12;
    const intervalMs = 5000;
    let lastStatusPayload = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const statusUrl = buildSignedUrl("/api/generate/comfy/status");
      const statusRes = await fetch(statusUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ generateUuid }),
      });

      const statusText = await statusRes.text();

      let statusData;
      try {
        statusData = JSON.parse(statusText);
      } catch (e) {
        return res
          .status(500)
          .json({ error: "解析状态接口返回失败", detail: statusText });
      }

      lastStatusPayload = statusData;
      console.log(
        `LibLib status response [${attempt}/${maxAttempts}]:`,
        JSON.stringify(statusData, null, 2),
      );

      const code = statusData?.code;
      const statusInfo = statusData?.data;
      const generateStatus = statusInfo?.generateStatus;
      const images = statusInfo?.images || [];

      // generateStatus: 5 = 任务成功，3 = 已生图
      if ((code === 0 && (generateStatus === 5 || generateStatus === 3)) && images.length > 0) {
        const imageUrl = images[0]?.imageUrl;
        if (imageUrl) {
          return res.json({ imageUrl });
        }
      }

      // 6 = 任务失败
      if (generateStatus === 6) {
        const msg = statusInfo?.generateMsg || statusData?.msg || "LibLib 生图失败";
        return res.status(500).json({ error: msg, raw: statusData });
      }

      // 还在排队/生成中，等待后继续查
      if (attempt < maxAttempts) {
        // eslint-disable-next-line no-await-in-loop
        await new Promise((resolve) => setTimeout(resolve, intervalMs));
      }
    }

    return res.status(504).json({
      error: "生图超时，请稍后重试",
      lastStatus: lastStatusPayload,
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "服务器内部错误", detail: String(err) });
  }
});

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});

