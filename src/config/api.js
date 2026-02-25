// LibLib API 基础配置
// 使用前请根据 LibLib 官方文档填写自己的信息

export const LIBLIB_API_CONFIG = {
  // LibLib 提供的 HTTP 网关地址
  baseUrl: "https://openapi.liblibai.cloud",

  // 你的 LibLib AK/SK（前端暴露存在泄露风险，正式环境建议通过后端中转）
  accessKey: "qTu2m0bQ2Ri5wXd9_FBgtQ",
  secretKey: "8G2rmLhXsLDadafZk5js57xcezR-8t6d",

  // 当前使用的模板 ID / 模型配置
  // 来自你提供的 JSON：4df2efa0f18d46dc9758803e478eb51c
  templateUuid: "4df2efa0f18d46dc9758803e478eb51c",

  // 工作流 ID（用于控制整体出图逻辑）
  // 来自你提供的 JSON：0001e8a0c624433f82696745fd2df4ef
  workflowUuid: "0001e8a0c624433f82696745fd2df4ef",

  // 工作流调用接口路径（需要按 LibLib 文档填写）
  // 你的 comfyui 生成接口路径
  workflowPath: "/api/generate/comfyui/app",
};

