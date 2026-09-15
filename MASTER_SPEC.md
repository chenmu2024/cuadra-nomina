# CuadraNomina.com 项目主规格书

> **最新范围覆盖（优先级高于后文原始假设）：** CuadraNomina 面向全球西班牙语用户，并非只面向墨西哥。全站通用页面使用中性西班牙语；墨西哥、西班牙、哥伦比亚、阿根廷、秘鲁和智利的术语、法规、公式与审核必须隔离在对应国家目录。后文关于“墨西哥目标市场”和 `es-MX` 的内容只适用于最初的墨西哥验证模块，不得作为全站默认规则。

> 文档版本：v2.0  
> 编制日期：2026-09-13  
> 项目阶段：验证期 / Solo Founder 版本  
> 目标市场：全球西班牙语用户；墨西哥为首个国家法规专区  
> 默认产品语言：中性西班牙语（es）；国家专区使用对应地区变体  
> 法律与公式状态：上线前必须由墨西哥当地会计师或劳动合规专业人士复核

---

## 0. 执行摘要

### 0.1 项目结论

LaboraFacil.mx 值得验证，但不应在第一阶段建设成完整的劳动合规或薪资 SaaS。一个人最适合切入的产品是：

> **面向墨西哥会计师事务所的 IMSS Factor de Integración 批量校验工具。**

用户上传一个不含姓名、CURP、RFC 的 Excel 文件，系统在浏览器本地计算并指出 Factor de Integración 和固定部分 SBC 的差异，解释原因，再导出复核清单。

首版的增长模式是“SEO 主导、行业分发辅助”，不是纯粹等待 Google 流量：

```text
专业内容与免费计算器
        ↓
Excel 模板和本地批量校验
        ↓
获得墨西哥会计师真实使用反馈
        ↓
验证付费意愿
        ↓
再开发账号、历史记录、提醒和订阅
```

### 0.2 第一阶段不做什么

首版明确不做：

- 完整薪资计算；
- Nómina CFDI 开具；
- IDSE、SUA 或 SAT 自动申报；
- 自动给出法律或会计结论；
- 浮动工资、混合工资的最终 SBC 判定；
- 员工年假使用、请假审批和离职结算；
- 多公司后台、角色权限和复杂订阅系统；
- 存储姓名、CURP、RFC、NSS 或原始工资 Excel；
- “无限公司、无限员工”等不可控承诺。

### 0.3 进入 SaaS 阶段的硬门槛

只有同时接近或达到以下指标，才进入账号和付费后台开发：

1. 访谈至少 10 名墨西哥会计师或 despacho 从业者；
2. 获得至少 20 个合格会计师线索；
3. 至少 5 名用户在不同日期重复使用批量校验；
4. 至少 3 名用户明确愿意按月支付 500–1,000 MXN；
5. 一名墨西哥专业会计师完成公式、边界和测试样例的书面复核；
6. 搜索流量中出现与 `factor de integración`、`SBC`、`IMSS` 有关的有效曝光，而不只是普通员工查询年假。

---

## 1. 产品定位

### 1.1 产品名称

- 主名称：**LaboraFacil.mx**
- 西班牙语描述：**Validador de Factor de Integración IMSS para despachos contables**
- 简短标语：**Revisa factores y SBC en minutos, sin subir datos personales.**

名称和 `.mx` 域名在购买或使用前应检查商标、公司名称和域名可用性。本项目不得使用“墨西哥首个”“官方工具”“IMSS 认证”等无法证明或可能造成误解的表述。

### 1.2 核心用户

#### 第一目标用户：独立会计师和小型事务所

- 同时服务 5–30 家中小企业；
- 员工数据主要在 Excel 或旧系统中维护；
- 需要定期检查入职周年、福利变化和 SBC；
- 不想替换完整薪资软件；
- 愿意为减少重复核对和返工付费。

#### 第二目标用户：10–100 人规模的中小企业

- 没有专职薪资合规团队；
- HR 或行政人员需要二次检查外包会计结果；
- 需要可解释、可导出的计算记录。

#### 非首要用户

- 只想查询自己有多少天年假的普通员工；
- 需要完整 ERP、薪资发放或税务申报的大企业；
- 要求产品替代专业会计意见的用户。

### 1.3 用户任务（Jobs to Be Done）

> 当我收到或维护一批员工的工资表时，我希望快速找出可能错误的 Factor de Integración 和固定部分 SBC，并看到每一项差异的计算依据，这样我可以在申报或复核前完成修正。

### 1.4 核心价值

- **快**：将逐行手算变成批量检查；
- **可解释**：每个结果显示公式、输入、规则版本和差异原因；
- **低风险**：首版在浏览器中本地处理文件；
- **容易采用**：继续使用用户已有的 Excel 工作流；
- **聚焦**：作为现有薪资软件的检查层，而不是要求用户迁移全部业务。

### 1.5 差异化

LaboraFacil 不与 Aspel NOI、CONTPAQi Nóminas 或完整 HR/Payroll 平台正面竞争。它的定位是：

```text
现有 Excel / 薪资系统
          ↓
LaboraFacil 独立复核
          ↓
异常、解释、纠错清单
```

可被用户感知的差异包括：

- 无需注册即可单人计算；
- Excel 在本地处理，不上传员工身份数据；
- 清楚显示“为什么不一致”；
- 规则有版本号、来源和更新时间；
- 对无法自动判断的情况明确标记“需要人工复核”，不制造虚假的确定性。

---

## 2. 商业假设与验证方法

### 2.1 需要验证的假设

| 编号 | 假设 | 验证方式 | 通过标准 |
|---|---|---|---|
| H1 | 会计师仍在 Excel 中手工核对 Factor/SBC | 10 次访谈 + 工作流演示 | 至少 6 人确认问题真实存在 |
| H2 | 批量校验比普通计算器更有价值 | 可用原型测试 | 至少 5 人上传真实脱敏样例 |
| H3 | 用户愿意为导出、历史和提醒付费 | 价格访谈 + 付费预售 | 至少 3 人付费或留下支付承诺 |
| H4 | B2B 搜索词能带来合格用户 | Search Console + 转化事件 | 90 天内出现目标词曝光及工具使用 |
| H5 | “本地处理、不上传”能增强信任 | 落地页 A/B 文案和访谈 | 多数测试用户认为这是明显优势 |

### 2.2 访谈对象

- 5 名独立会计师；
- 3 名小型 despacho 的薪资操作人员；
- 2 名中小企业 HR/行政负责人；
- 如能获得，再访谈 1 名劳动或社会保险合规顾问。

### 2.3 访谈问题

不要先介绍产品，先了解现状：

1. 你现在如何计算或检查 Factor de Integración？
2. 一次通常处理多少家公司、多少名员工？
3. 哪些情况最容易出错？
4. 入职周年或福利变化如何被发现？
5. 错误被发现时造成了什么返工或风险？
6. 你目前使用哪些软件，仍有哪些步骤需要 Excel？
7. 你是否愿意提供一份脱敏后的表格供测试？
8. 如果工具能在几分钟内输出差异清单，你会在什么情况下付费？
9. 499、799、999 MXN/月分别给你什么感觉？
10. 哪些数据你绝不会上传到第三方网站？

不得把“留下邮箱”当成付费意愿。有效证据的强度依次为：实际付款、签署试用协议、提供真实脱敏数据、重复使用、口头表示感兴趣、留下邮箱。

---

## 3. 法律和计算边界

### 3.1 核心官方来源

产品中的法律说明以官方文本为主，第三方文章只能用于理解，不能作为唯一依据：

- [Ley Federal del Trabajo（LFT）](https://www.diputados.gob.mx/LeyesBiblio/pdf/LFT.pdf)
- [Ley del Seguro Social（LSS）](https://www.diputados.gob.mx/LeyesBiblio/pdf/LSS.pdf)
- [Ley Federal de Protección de Datos Personales en Posesión de los Particulares（LFPDPPP）](https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf)
- [Google Search：创建实用、可靠、以用户为中心的内容](https://developers.google.com/search/docs/fundamentals/creating-helpful-content)
- [Google Search Essentials](https://developers.google.com/search/docs/essentials)

法律内容最后核对日期为 **2026-09-13**。网站必须在页脚和每个计算结果中显示规则版本及复核日期。

### 3.2 当前计算范围

V0 只计算以下场景：

- 固定日薪；
- 已知的年度 aguinaldo 天数；
- 已知的 vacaciones 天数或适用服务年度；
- 已知的 prima vacacional 百分比；
- 基于这些固定福利计算 Factor de Integración；
- 基于用户日薪与系数计算“固定部分 SBC 估算值”；
- 与用户表格中的现有 factor/SBC 做数学差异比较。

V0 不对以下场景给出最终结论：

- salario variable 或 mixto；
- 奖金、佣金、食宿、储蓄基金、股权及其他福利的纳入/排除；
- 法定上下限、UMA 或特殊行业规则的最终适用；
- 缺勤、停薪、工伤、离职、重新入职等特殊情况；
- 历史期间追溯、跨法改日期计算；
- 用户自定义合同条款是否合法。

遇到这些情况，结果状态必须是 `REQUIERE_REVISION`，不能显示“合规”或“正确”。

### 3.3 术语分离

系统必须分开处理以下概念：

1. **Año de servicio aplicable**：用于选择该服务年度对应的福利标准；
2. **Antigüedad cumplida**：截至计算日已经完整经过的年数；
3. **Vacaciones base para el factor**：用于 Factor de Integración 的年度福利天数；
4. **Vacaciones devengadas/proporcionales**：某段期间累计或离职结算的假期权益。

V0 只实现前 3 项。不得用 `antigüedad < 1 → 0 días` 的函数直接计算入职员工的 Factor，因为这会造成错误的低系数。

### 3.4 服务年度与法定假期表

基础表按照 LFT 第 76 条配置：

| 适用服务年度 | 法定最低年假天数 |
|---:|---:|
| 1 | 12 |
| 2 | 14 |
| 3 | 16 |
| 4 | 18 |
| 5 | 20 |
| 6–10 | 22 |
| 11–15 | 24 |
| 16–20 | 26 |
| 21–25 | 28 |
| 26–30 | 30 |
| 31–35 | 32 |

若用户合同福利高于法定标准，应允许手动输入实际福利，并清楚区分：

- `mínimo legal`；
- `prestación contractual`；
- `valor usado en el cálculo`。

### 3.5 Factor de Integración 公式

在 V0 支持的固定福利范围内：

```text
Días de prima = Días de vacaciones × Porcentaje de prima vacacional

Factor exacto =
(365 + Días de aguinaldo + Días de prima) / 365

Factor mostrado = Factor exacto，按约定规则保留 4 位小数

SBC fijo estimado = Salario diario × Factor mostrado
```

默认法定最低参数：

- `días de aguinaldo = 15`；
- `prima vacacional = 25%`；
- 分母固定使用 `365`；
- 闰年不自动改为 `366`。

关于分母、系数中间舍入和 SBC 最终舍入的实现口径，必须在发布前由墨西哥会计师确认，并将确认结果记录到 `rule_version`。产品不得因为选择了 2024 年就自动把分母改成 366。

### 3.6 舍入规则

禁止使用二进制浮点数配合 `Number.EPSILON` 作为财务级舍入方案。计算层应使用十进制定点库，规则为：

- 原始输入以字符串读取；
- 中间值保留高精度；
- Factor 展示为 4 位小数；
- 金额展示为 2 位小数；
- 默认舍入模式为 decimal half-up；
- 同时保留 `factorExacto` 和 `factorMostrado`；
- 计算报告必须说明 SBC 使用的是精确 factor 还是 4 位展示 factor；
- 任何规则调整均提高 `rule_version`，历史报告不得静默变化。

### 3.7 参考实现

以下实现用于工程起点，不代表未经专业复核即可用于申报：

```typescript
import Decimal from "decimal.js";

Decimal.set({ precision: 24, rounding: Decimal.ROUND_HALF_UP });

export type CalculationStatus =
  | "CALCULADO"
  | "REQUIERE_REVISION"
  | "ENTRADA_INVALIDA";

export interface FactorInput {
  serviceYear: number;
  dailySalary: string;
  aguinaldoDays?: string;
  vacationPremiumPct?: string; // 25 表示 25%
  contractualVacationDays?: number;
  salaryType?: "fijo" | "variable" | "mixto";
}

export interface FactorResult {
  ruleVersion: string;
  status: CalculationStatus;
  statutoryVacationDays: number;
  vacationDaysUsed: number;
  premiumDays: string;
  exactFactor: string;
  displayedFactor: string;
  estimatedFixedSbc: string | null;
  warnings: string[];
}

export function getStatutoryVacationDays(serviceYear: number): number {
  if (!Number.isInteger(serviceYear) || serviceYear < 1) {
    throw new Error("serviceYear debe ser un entero mayor o igual a 1");
  }

  if (serviceYear <= 5) return 10 + 2 * serviceYear;
  return 22 + 2 * Math.floor((serviceYear - 6) / 5);
}

export function calculateFixedFactor(input: FactorInput): FactorResult {
  const salaryType = input.salaryType ?? "fijo";
  const statutoryDays = getStatutoryVacationDays(input.serviceYear);
  const vacationDays = input.contractualVacationDays ?? statutoryDays;
  const aguinaldo = new Decimal(input.aguinaldoDays ?? "15");
  const premiumRate = new Decimal(input.vacationPremiumPct ?? "25").div(100);
  const salary = new Decimal(input.dailySalary);
  const warnings: string[] = [];

  if (salary.isNegative() || aguinaldo.isNegative() || premiumRate.isNegative()) {
    throw new Error("Los valores no pueden ser negativos");
  }

  if (vacationDays < statutoryDays) {
    warnings.push("Los días capturados son menores al mínimo legal configurado.");
  }

  const premiumDays = new Decimal(vacationDays).mul(premiumRate);
  const exactFactor = new Decimal(365).plus(aguinaldo).plus(premiumDays).div(365);
  const displayedFactor = exactFactor.toDecimalPlaces(4, Decimal.ROUND_HALF_UP);

  if (salaryType !== "fijo") {
    warnings.push("El salario variable o mixto requiere revisión profesional.");
  }

  return {
    ruleVersion: "MX-LFT-LSS-2026-09-v1",
    status: salaryType === "fijo" ? "CALCULADO" : "REQUIERE_REVISION",
    statutoryVacationDays: statutoryDays,
    vacationDaysUsed: vacationDays,
    premiumDays: premiumDays.toFixed(4),
    exactFactor: exactFactor.toFixed(12),
    displayedFactor: displayedFactor.toFixed(4),
    estimatedFixedSbc:
      salaryType === "fijo"
        ? salary.mul(displayedFactor).toDecimalPlaces(2).toFixed(2)
        : null,
    warnings,
  };
}
```

### 3.8 最低测试集

| 场景 | 预期结果 |
|---|---|
| 服务年度 1，15 天 aguinaldo，25%，日薪 250 | 12 天；factor 1.0493；SBC 262.33 |
| 服务年度 2，同上 | 14 天；factor 1.0507；SBC 262.68 |
| 服务年度 5，同上 | 20 天；factor 1.0548；SBC 263.70 |
| 服务年度 6、7、10 | 都使用 22 天 |
| 服务年度 11 | 使用 24 天；factor 1.0575 |
| 2024 与 2026、参数相同 | 不因闰年改变 factor |
| 日薪字符串 `10.075` 的金额舍入 | half-up 后为 10.08，不得为 10.07 |
| 服务年度 0、负数、小数 | 输入错误，不计算 |
| 合同年假低于法定表 | 计算可展示，但必须高亮警告 |
| salario variable/mixto | `REQUIERE_REVISION`，不输出最终 SBC 结论 |
| Excel 中含无效日期或公式单元格 | 标记具体行和错误原因，不中断整批处理 |

测试中使用的每个“官方预期值”都应记录来源和专业复核人。不得只测试自己代码推导出的结果。

---

## 4. V0 产品功能规格

### 4.1 页面结构

首发只做 3 个索引页面：

```text
/
├── /factor-de-integracion-imss
├── /tabla-factor-de-integracion
└── /plantilla-factor-integracion-imss-excel
```

暂不创建按年份拆分的 URL。年份只作为页面中已核验的状态信息，例如“Actualizado y revisado en 2026”。当年份变化但规则不变时更新内容，不创建近似重复页。

### 4.2 首页 `/`

首页只承担品牌和导航，不写成泛化的“劳工合规平台”。

#### Hero 文案

```text
H1: Revisa el Factor de Integración IMSS antes de reportarlo

Subtítulo:
Calcula un caso o valida un archivo de Excel en tu navegador.
Detecta diferencias y obtén una explicación clara sin subir nombres,
CURP, RFC ni archivos de nómina a nuestros servidores.

CTA principal: Validar mi archivo
CTA secundario: Calcular un empleado
```

#### 信任说明

```text
• Procesamiento local en tu navegador
• Fórmulas visibles y versionadas
• Fuentes legales enlazadas
• Diseñado para revisión; no sustituye el criterio profesional
```

### 4.3 主工具页 `/factor-de-integracion-imss`

这是首发的核心流量页和转化页，应把单人计算、批量校验和专业解释集中在同一搜索意图下。

#### 建议 Title

```text
Calculadora de Factor de Integración IMSS 2026 y Validador Excel | LaboraFacil
```

#### 建议 H1

```text
Calculadora y validador de Factor de Integración IMSS
```

#### 页面模块顺序

1. 简短定义和更新时间；
2. 单人计算器；
3. 结果解释；
4. Excel 批量校验器；
5. 支持范围与人工复核提示；
6. 公式和完整算例；
7. LFT/LSS 官方来源；
8. 常见问题；
9. Excel 模板 CTA；
10. 价格/早期体验 CTA。

#### 单人计算器字段

- `Fecha de ingreso`；
- `Fecha de cálculo`；
- `Año de servicio aplicable`，系统推断但允许用户确认；
- `Tipo de salario`：fijo / variable / mixto；
- `Salario diario`；
- `Días de aguinaldo`，默认 15；
- `Prima vacacional`，默认 25%；
- `Días de vacaciones contractuales`，默认使用法定表。

#### 结果面板

必须显示：

- 法定最低假期天数；
- 本次实际使用的假期天数；
- aguinaldo 天数；
- prima vacacional；
- 完整代入公式；
- 精确 factor 和 4 位展示 factor；
- 固定部分 SBC 估算；
- 规则版本及复核日期；
- 警告和不支持的场景；
- “复制结果”和“下载 PDF”不在 V0 首发，优先做“复制计算明细”。

结果状态使用三个等级：

| 状态 | 含义 | 视觉表达 |
|---|---|---|
| `COINCIDE` | 与当前值按配置容差一致 | 绿色，但不用“完全合规” |
| `DIFERENCIA` | 存在数学差异 | 橙色，显示差额与可能原因 |
| `REQUIERE_REVISION` | 超出自动计算范围 | 蓝/灰色，提示专业复核 |

禁止使用“IMSS 已验证”“100% 合规”“保证避免罚款”等文案。

### 4.4 Excel 批量校验

#### 本地处理要求

- 使用浏览器 File API 读取文件；
- 默认不将文件内容发送至服务器；
- 刷新或关闭页面后清除内存数据；
- 分析埋点不得记录单元格内容、文件名、工资或员工标识；
- 页面显著展示“Tu archivo no sale de este dispositivo”；
- 提供“清除本地数据”按钮；
- 文件解析失败时不得把文件上传到错误监控服务。

#### 输入模板字段

| 字段 | 必填 | 示例 | 说明 |
|---|---:|---|---|
| `empleado_ref` | 是 | EMP-001 | 由用户自行设置的匿名引用，不要姓名/CURP |
| `fecha_ingreso` | 是 | 2023-06-15 | ISO 日期 |
| `fecha_calculo` | 否 | 2026-09-13 | 空值使用页面选择日期 |
| `tipo_salario` | 是 | fijo | variable/mixto 只标记人工复核 |
| `salario_diario` | 是 | 250.00 | 使用字符串解析为十进制 |
| `dias_aguinaldo` | 否 | 15 | 空值使用默认值 |
| `prima_vacacional_pct` | 否 | 25 | 25 表示 25% |
| `dias_vacaciones_contractuales` | 否 | 14 | 空值使用规则表 |
| `factor_registrado` | 否 | 1.0507 | 用于差异比较 |
| `sbc_registrado` | 否 | 262.68 | 用于差异比较 |

模板顶部不得放合并单元格。日期、百分比和金额应附示例说明。下载包中同时提供：

- 空白模板；
- 5 行虚构数据示例；
- 字段说明；
- 隐私提示；
- 当前 `rule_version`。

#### 输出字段

| 字段 | 说明 |
|---|---|
| `empleado_ref` | 保留用户匿名引用 |
| `anio_servicio_aplicable` | 推断的服务年度 |
| `dias_vacaciones_minimos` | 当前规则表值 |
| `dias_vacaciones_usados` | 本次计算值 |
| `factor_calculado` | 4 位小数 |
| `factor_registrado` | 用户原值 |
| `diferencia_factor` | 两者差异 |
| `sbc_fijo_estimado` | 支持场景下的估算 |
| `sbc_registrado` | 用户原值 |
| `diferencia_sbc` | 金额差异 |
| `estado` | COINCIDE / DIFERENCIA / REQUIERE_REVISION / ERROR |
| `motivo` | 机器可读原因代码 |
| `explicacion` | 西班牙语人类可读解释 |
| `rule_version` | 使用的规则版本 |

#### 容量限制

V0 建议：

- 单个文件最大 2 MB；
- 单次最多 500 行；
- 仅支持 `.xlsx` 和 `.csv`；
- 超限时给出明确提示，不尝试上传到服务器处理；
- 免费用户可以查看全部结果，用“导出整理后的纠错清单”测试付费意愿，不要一开始把核心价值全部遮住。

### 4.5 对照表页 `/tabla-factor-de-integracion`

页面提供：

- 服务年度；
- 法定最低年假；
- 15 天 aguinaldo + 25% prima 下的参考 factor；
- 自定义福利入口；
- 每一列的公式说明；
- 规则更新时间和官方来源；
- “下载 Excel 模板”入口。

不要把页面称为 `Tabla Oficial`。建议标题：

```text
Tabla de referencia del Factor de Integración IMSS
```

### 4.6 模板页 `/plantilla-factor-integracion-imss-excel`

页面核心是可直接下载的免费模板和使用说明。

首版优先允许直接下载，不强制邮箱换下载。下载完成后可邀请用户自愿订阅更新：

```text
¿Quieres recibir avisos cuando cambie una regla o la plantilla?
```

邮箱表单必须包含：

- 订阅目的；
- 隐私声明链接；
- 明确同意复选框；
- 退订机制；
- 服务端限流和机器人防护。

不得通过浏览器匿名密钥直接向数据库的 `leads` 表开放无限写入。

---

## 5. SEO 策略

### 5.1 SEO 原则

1. 优先服务搜索者，不为每个近义关键词生成一页；
2. 一个搜索意图对应一个权威页面；
3. 所有法律内容标注作者、专业复核者、来源和更新时间；
4. 公式必须可见，结果必须可解释；
5. 不发布未经审核的大量 AI 内容；
6. 不把 FAQ 富媒体结果或 Google AI Overview 当成可保证的增长来源；
7. 不直接相加关键词工具中的近义词搜索量；
8. 关键词数据必须记录工具、国家、语言和抓取日期。

### 5.2 页面优先级

#### P0：首发

| URL | 搜索意图 | 商业作用 |
|---|---|---|
| `/factor-de-integracion-imss` | 计算 factor、SBC、理解公式 | 核心工具与转化 |
| `/tabla-factor-de-integracion` | 查找标准表 | 收藏、链接、回访 |
| `/plantilla-factor-integracion-imss-excel` | 下载模板、批量计算 | 获取高意向使用者 |

#### P1：验证后建设

| URL | 搜索意图 | 备注 |
|---|---|---|
| `/como-calcular-factor-de-integracion` | 教程和完整算例 | 与主工具页内容要明显区分 |
| `/errores-factor-integracion-imss` | 常见错误和检查清单 | 贴近付费问题 |
| `/sbc-modificacion-aniversario` | 周年变化与复核流程 | 需专业审核 |
| `/dias-de-vacaciones-mexico` | 年假查询 | 作为上层流量，不作为首发核心 |

#### 暂不建设

- `/factor-de-integracion-2025`、`/factor-de-integracion-2026` 等年度重复页；
- 只替换城市名、年份或近义词的页面；
- 学校假期、Semana Santa、公共节假日等偏离 B2B 主题的内容；
- 没有原创算例或工具价值的短文章。

### 5.3 SEMrush 关键词数据使用规则

原项目提供的关键词、月搜索量、KD 和 CPC 已由项目方确认为 SEMrush 真实数据。本规格将其作为 SEO 的初始关键词基线，完整数据见附录 A。

使用时遵守以下规则：

1. 在项目数据台账中补录 SEMrush 数据库地区、设备、导出日期和 CPC 币种；
2. 搜索量用于判断相对优先级，不把近义关键词的搜索量直接相加作为页面潜在流量；
3. 查看实际 SERP，确认相似关键词是否属于同一搜索意图；
4. 同一意图的近义词合并到同一页面，自然分布在 Title、H1、H2、正文、表格、计算器标签和常见问题中；
5. 不为每个关键词建立独立页面，不机械重复完整关键词；
6. 标记用户角色：empleado / contador / RRHH / patrón；
7. 标记商业阶段：informativo / herramienta / plantilla / compra；
8. 发布后使用 Search Console 的真实 query、展示、点击和转化数据修正页面；
9. 每季度重新导出 SEMrush 数据并保留历史快照，观察搜索量和 SERP 变化。

### 5.4 每个专业页面的最低内容标准

- 一句话回答搜索问题；
- 可立即使用的工具、表或模板；
- 公式和至少两个完整算例；
- 支持范围和不支持范围；
- 官方来源直链；
- 作者与专业复核者；
- `Última revisión` 日期；
- `rule_version`；
- 修改记录；
- 指向相关工具的自然内部链接；
- 原创截图、匿名样例或下载文件。

### 5.5 结构化数据

允许使用：

- `Organization`；
- `WebSite`；
- 面包屑 `BreadcrumbList`；
- 内容真实对应时的 `Article` 或 `SoftwareApplication`。

FAQ 可以继续作为普通页面内容，但不得把 FAQ Schema 视为获得富媒体展示的策略或 KPI。结构化数据必须与页面可见内容一致。

### 5.6 技术 SEO

- 关键正文和首屏计算器说明使用服务端渲染或静态生成；
- 工具的交互逻辑可以在客户端执行；
- 每页唯一 title、H1、canonical 和 description；
- 自动生成 sitemap，但只包含可索引的正式页面；
- 测试环境、搜索结果页和参数页设置 `noindex`；
- 保证移动端可用和键盘可操作；
- 控制脚本体积，Excel 库按需加载；
- 结果页不创建无限可索引 URL；
- 日期和年份更新后不得改变 URL；
- 西班牙语文本由墨西哥母语人士校对；
- 404、重定向、canonical 和 structured data 纳入发布检查。

### 5.7 行业分发计划

SEO 是主渠道，但每周必须执行主动分发：

- 邀请 3–5 位会计师试用；
- 在不违反群规的前提下分享免费模板和计算说明；
- 发布一个真实、脱敏的错误案例；
- 联系财会博客、培训机构或大学课程页争取引用；
- 在 LinkedIn 发布一张计算对照图或实务检查清单；
- 根据问题更新工具和 FAQ；
- 不购买垃圾外链，不群发未经同意的营销消息。

### 5.8 SEO 预期

以下为经营规划区间，不是承诺：

- 0–3 个月：建立收录、收集真实 query 和用户反馈；
- 3–6 个月：判断核心页是否进入有意义排名；
- 6–12 个月：判断自然搜索能否稳定带来合格会计师；
- 12 个月以后：只有在转化成立时才继续扩充内容集群。

---

## 6. 转化与定价

### 6.1 转化漏斗

```text
Google / 行业推荐
        ↓
完成一次单人计算
        ↓
下载模板或校验 Excel
        ↓
看到真实差异
        ↓
留下更新订阅 / 申请 Beta
        ↓
重复使用
        ↓
购买导出、历史或提醒
```

### 6.2 V0 转化设计

首版不要急于强制注册。建议：

- 单人计算：完全免费；
- 表格查看：完全免费；
- Excel 本地校验：免费试用；
- 模板下载：无需强制留邮箱；
- 结果页 CTA：申请 `Beta para despachos`；
- 通过人工沟通测试 499、799、999 MXN/月三个价格点；
- 可向愿意参与反馈的首批用户提供限期创始会员价格。

### 6.3 V1 定价假设

在付费验证后，可测试：

| 方案 | 建议价格 | 主要限制与价值 |
|---|---:|---|
| Gratis | 0 MXN | 单人计算、参考表、本地预览 |
| Profesional | 499 MXN/月 | 5 家公司、历史记录、标准导出、提醒 |
| Despacho | 999 MXN/月 | 20 家公司、更高批量额度、批量导出、优先支持 |
| Despacho Plus | 单独报价 | 更大额度、多席位、导入协助 |

价格是待验证假设，页面应说明是否含 IVA。不要提供“无限公司、无限员工”，避免大客户造成不可控的计算、存储和客服成本。

### 6.4 收入现实检查

以 999 MXN/月估算，在支付费用、税费、退款、基础设施和支持成本之前：

| 付费客户 | 月度名义经常性收入 |
|---:|---:|
| 5 | 4,995 MXN |
| 20 | 19,980 MXN |
| 50 | 49,950 MXN |
| 100 | 99,900 MXN |

因此早期目标不是“流量最大化”，而是证明会计师愿意反复使用和付费。

---

## 7. 技术架构

### 7.1 V0 架构原则

- 静态/服务端渲染内容页；
- 计算和 Excel 解析在浏览器中执行；
- 无账号、无员工数据库、无原始文件上传；
- 仅保存匿名产品事件和用户明确提交的联系信息；
- 规则数据与界面分离，并带版本号；
- 每个计算结果可以复现。

### 7.2 建议技术栈

- 前端：受支持的稳定版 Next.js + TypeScript；
- UI：Tailwind CSS 或同类轻量方案；
- 校验：Zod 或同类 schema 校验；
- 十进制计算：decimal.js 或同类成熟十进制库；
- Excel：支持浏览器本地解析的成熟库，按需加载；
- 测试：Vitest + 浏览器端端到端测试；
- 部署：支持墨西哥访问速度、HTTPS 和自定义域名的平台；
- 分析：隐私友好的事件分析，不采集表格字段值；
- 错误监控：过滤文件名、输入值和个人数据后再上报。

不要在规格中锁定过时的大版本号。正式开发时选择仍受支持的稳定版本，并提交 lockfile。

### 7.3 规则配置

规则不要散落在组件里，应集中管理：

```typescript
export interface RuleSet {
  id: string;
  jurisdiction: "MX";
  effectiveFrom: string;
  reviewedAt: string;
  reviewedBy: string;
  yearDaysDenominator: "365";
  defaultAguinaldoDays: string;
  defaultVacationPremiumPct: string;
  vacationBands: Array<{
    fromServiceYear: number;
    toServiceYear: number | null;
    days: number;
  }>;
  sources: Array<{
    title: string;
    url: string;
    article?: string;
  }>;
}
```

每次规则变更必须：

1. 新建规则版本；
2. 更新来源与复核时间；
3. 扩充回归测试；
4. 在网站公开 changelog；
5. 不覆盖历史报告使用的旧版本。

### 7.4 V0 数据流

```text
用户选择 Excel
      ↓
浏览器读取 ArrayBuffer
      ↓
本地 schema 校验
      ↓
本地十进制计算
      ↓
生成浏览器内结果表
      ↓
用户本地导出

服务器仅收到匿名事件：
tool_started / validation_completed / error_count_bucket / export_clicked
```

`error_count_bucket` 只记录区间，例如 `0`、`1-5`、`6-20`、`20+`，不得记录具体员工信息或工资。

### 7.5 V1 数据架构原则

只有验证付费后才加入 Supabase 或其他数据库。建议把身份档案、业务数据和计费权限分离：

- `profiles`：用户可修改自己的显示信息，但不包含可自行修改的订阅权限；
- `billing_subscriptions`：只允许用户读取自己的状态，只能由服务器/支付 webhook 写入；
- `companies`：明确 owner；
- `employee_records`：尽量使用匿名内部编号；
- `calculation_runs`：记录规则版本和输入摘要，不默认保存完整原始文件；
- `audit_events`：记录关键权限和数据操作；
- `marketing_contacts`：与员工业务数据完全隔离。

#### 安全权限最低要求

- RLS 默认开启；
- INSERT、SELECT、UPDATE、DELETE 分别定义策略；
- UPDATE 同时检查旧行归属和新行归属；
- 客户端不得写 `subscription_tier`、`role`、额度或支付状态；
- service role 密钥只存在于服务端；
- 支付 webhook 验证签名并保证幂等；
- 邀请、登录、导入和联系表单均有限流；
- 跨租户访问纳入自动化安全测试；
- 数据导出和删除流程在正式收费前完成。

#### 订阅权限示例

```sql
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

create table public.billing_subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan_code text not null check (plan_code in ('gratis', 'profesional', 'despacho')),
  status text not null,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.billing_subscriptions enable row level security;

create policy "read own profile"
on public.profiles for select
using (auth.uid() = id);

create policy "update own display profile"
on public.profiles for update
using (auth.uid() = id)
with check (auth.uid() = id);

create policy "read own subscription"
on public.billing_subscriptions for select
using (auth.uid() = user_id);

revoke insert, update, delete on public.billing_subscriptions from anon, authenticated;
```

实际 SQL 仍需在所用平台中做权限测试，不能把示例直接视为完整生产安全方案。

---

## 8. 隐私、安全与合规

### 8.1 数据最小化

V0 不需要以下数据：

- 姓名；
- CURP；
- RFC；
- NSS；
- 住址、电话；
- 银行信息；
- 原始企业工资文件。

模板中的 `empleado_ref` 应使用匿名编号。若用户上传的文件包含额外列，解析器应忽略这些列，并提示用户使用官方模板重新导入；不得静默读取或发送。

### 8.2 隐私声明最低内容

正式隐私声明至少说明：

- 数据控制者身份和地址；
- 收集的数据类别；
- 必要与可选处理目的；
- 使用的分析、托管、支付和邮件处理商；
- 是否存在跨境处理；
- 保存期限；
- 用户限制处理、撤回同意和行使 ARCO 权利的方法；
- 联系邮箱；
- 安全事件通知方式；
- 声明的更新时间。

只有在经过实际架构核实后，才可以写“不会上传”“不会转移”等绝对表述。使用托管、支付、分析和邮件服务时，应准确披露其数据处理角色。

### 8.3 免责文案

建议在计算器附近，而不仅是页脚，显示：

```text
Esta herramienta ofrece una estimación para fines de revisión operativa.
No sustituye la determinación realizada por un contador, especialista laboral
o la autoridad competente. Los casos con salario variable, mixto o prestaciones
especiales requieren revisión profesional.
```

免责条款不能替代正确计算、合理安全措施或适用的法律责任。

### 8.4 安全检查清单

- 所有外部依赖锁定版本并定期审计；
- 文件类型通过内容和结构验证，不能只看扩展名；
- 对公式注入进行转义，导出的 CSV/XLSX 文本不得以危险公式开头；
- 限制文件大小、行数和解析时间；
- 不执行宏；
- 内容安全策略和安全响应头；
- 管理后台启用多因素认证；
- 备份和恢复至少每季度演练；
- 建立删除、导出、泄露响应和供应商变更流程；
- 上线付费和云端员工数据前安排一次独立安全审查。

---

## 9. 分析事件与经营指标

### 9.1 允许记录的匿名事件

- `calculator_started`；
- `calculator_completed`；
- `excel_template_downloaded`；
- `excel_validation_started`；
- `excel_validation_completed`；
- `validation_result_bucket`；
- `export_clicked`；
- `beta_interest_submitted`；
- `source_link_clicked`。

禁止记录：工资、factor 原值、SBC、员工引用、日期、文件名、CURP、RFC、公司名称和 Excel 单元格内容。

### 9.2 北极星指标

验证期的北极星指标不是 PV，而是：

> **每周完成批量校验并查看或导出结果的合格会计师人数。**

### 9.3 核心指标

| 指标 | 定义 | 早期目标 |
|---|---|---:|
| 工具完成率 | 完成计算 / 开始计算 | >50% |
| Excel 完成率 | 成功解析 / 选择文件 | >70% |
| 重复使用人数 | 30 天内两次以上完成校验 | 首批达到 5 人 |
| B2B 线索率 | 合格会计师线索 / 工具用户 | 观察，不提前硬定 |
| 付费验证 | 实际付款或可撤销订金 | 首批至少 3 人 |
| 搜索质量 | B2B 目标 query 的点击占比 | 持续上升 |
| 结果纠错率 | 出现差异的批次占比 | 用于价值判断，不用于营销夸大 |

不得把普通员工访问年假页的流量当成 B2B 产品成功。

---

## 10. 单人执行路线图

### Phase 0：需求与公式验证（7–10 天）

目标：确认问题、口径和付费可能性，暂不建设账号系统。

- 完成 10 次用户访谈；
- 收集 3–5 份脱敏 Excel 样例；
- 与当地会计师确认 365 分母、服务年度、舍入和周年变化口径；
- 建立规则来源表和首版黄金测试数据；
- 绘制可点击原型；
- 测试“批量差异清单”是否比单人计算器更有价值；
- 重新研究墨西哥目标关键词和实际 SERP；
- 确认域名、品牌和收款条件。

**退出条件：** 至少 6/10 访谈对象确认问题真实，至少 3 人愿意试用真实脱敏文件。否则暂停开发并重新定位。

### Phase 1：公开 V0（15 个工作日）

#### 第 1–3 天：规则引擎

- 建立版本化规则配置；
- 使用十进制计算；
- 完成最低测试集；
- 由专业人士复核测试样例；
- 明确不支持场景。

#### 第 4–7 天：核心工具

- 单人计算器；
- 可解释结果面板；
- 服务年度推断与人工确认；
- 移动端和键盘可用性；
- 本地 Excel 解析原型。

#### 第 8–10 天：批量校验

- 模板下载；
- 行级错误提示；
- 差异状态和原因代码；
- 安全导出；
- 文件大小、格式和异常测试；
- 确认网络请求中不包含表格数据。

#### 第 11–12 天：内容与信任

- 主工具页完整西班牙语内容；
- 对照表页；
- 模板页；
- 作者、复核者、来源、更新时间和 changelog；
- 隐私声明、使用条款和免责提示。

#### 第 13–15 天：上线质量

- SEO 元数据、canonical、sitemap、robots；
- 性能和移动端测试；
- 分析事件隐私检查；
- 错误监控脱敏；
- 生产域名、HTTPS、备份配置；
- 提交 Search Console；
- 邀请首批会计师，而不是上线后被动等待。

### Phase 2：90 天验证运营

每周：

- 联系 3–5 位目标用户；
- 查看真实搜索 query；
- 修复一个主要使用障碍；
- 发布或更新一个经审核的实务内容；
- 记录访谈、重复使用和价格反馈；
- 检查法律来源是否变化。

每月：

- 复盘合格用户而不是总流量；
- 检查规则和依赖版本；
- 复核转化路径；
- 与专业审核人确认是否需要更新内容；
- 决定继续、收窄或停止。

### Phase 3：最小付费闭环（达到门槛后，6–10 周）

- 登录和组织账户；
- 受控的多公司功能；
- 计算历史和规则版本；
- 周年复核提醒；
- 限额而非无限量套餐；
- 支付、发票/税务流程和退款政策；
- 数据导出、删除和审计记录；
- 服务器端计费权限；
- 正式隐私影响评估和安全复核。

### Phase 4：选择性扩展

仅根据付费用户反复提出的问题扩展：

- 更复杂固定福利；
- 周年批量计划；
- 团队协作；
- 历史规则版本；
- Aguinaldo 或 PTU 工具；
- 年假比例和离职计算。

每加入一个新法律计算模块，都必须重复“来源—专业复核—黄金测试—版本化—公开边界”的流程。

---

## 11. 首发验收标准

### 11.1 计算准确性

- 法定年假梯度的全部边界测试通过；
- 第一服务年度使用 12 天，不因入职未满一年返回 0；
- 2024 不因闰年自动切换 366 分母；
- 十进制 `half-up` 舍入测试通过；
- 支持和不支持场景明确分流；
- 每个结果包含规则版本；
- 黄金测试由墨西哥专业人士签字或书面确认。

### 11.2 隐私与安全

- 浏览器网络面板确认 Excel 内容未上传；
- 分析和错误监控不含用户输入；
- 导出文件防止公式注入；
- 文件超限、损坏、空表、错误列名不会造成崩溃；
- 联系表单有同意、限流和机器人防护；
- 页面真实说明使用的第三方服务。

### 11.3 SEO 与内容

- 三个页面有独立搜索意图；
- 没有年度重复页或关键词堆砌；
- 主要内容无需执行客户端 JavaScript 即可读取；
- 官方法律来源可访问；
- 作者、复核人、日期和 changelog 可见；
- title/H1/canonical/sitemap/robots 正确；
- 西班牙语经过 es-MX 人工校对。

### 11.4 用户体验

- 新用户在 60 秒内完成单人计算；
- 使用模板的用户在 3 分钟内完成批量校验；
- 每个错误精确到 Excel 行；
- 用户能理解差异原因和下一步；
- 移动端能完成单人计算；
- 桌面端能顺畅查看批量结果；
- 无障碍标签、焦点和错误提示完整。

---

## 12. 风险、缓解与停止条件

| 风险 | 影响 | 缓解方式 |
|---|---|---|
| 公式或法律理解错误 | 高 | 当地专业复核、版本化规则、公开来源和边界 |
| SEO 起量慢 | 高 | SEO 主导但主动访谈和行业分发并行 |
| 员工流量不转化 | 高 | 先做 factor/SBC B2B 页面，年假页后置 |
| 用户不愿上传工资表 | 高 | 浏览器本地处理、匿名模板、可验证隐私说明 |
| 与大型薪资软件竞争 | 中 | 定位为检查层，不做完整 payroll |
| 一个人客服过载 | 高 | 限额套餐、明确支持范围、知识库、自助诊断 |
| 大量免费用户但无人付费 | 高 | 以重复批量使用和预售为门槛，而不是 PV |
| 法规变化 | 高 | 每月来源检查、规则版本、changelog、到期复核提醒 |
| 数据泄露 | 高 | V0 不存员工数据；V1 数据最小化和独立安全审查 |

出现以下任一情况，应暂停扩张：

- 完成 15 次目标用户访谈仍无法确认高频问题；
- 上线 90 天且经过主动分发，仍没有 5 个重复批量用户；
- 没有用户愿意提供脱敏样例；
- 6 个月内无人愿意实际付款；
- 专业人士认为核心计算无法在当前范围内可靠自动化；
- 获客成本或人工支持成本明显高于可接受订阅收入。

暂停不等于失败。可以退回到免费 SEO 工具、一次性 Excel 模板、咨询获客页或直接停止。

---

## 13. 上线文案基线（西班牙语）

### 13.1 隐私优势

```text
Tu archivo se procesa localmente en este navegador.
LaboraFacil no necesita nombres, CURP, RFC ni NSS para revisar los cálculos.
Usa la plantilla con referencias anónimas y evita incluir datos innecesarios.
```

只有在技术检查证明文件确实不离开设备时，才能使用这段文案。

### 13.2 结果警告

```text
Resultado para revisión

El cálculo corresponde únicamente al componente fijo indicado y a las
prestaciones capturadas. No contempla percepciones variables, mixtas,
topes ni situaciones especiales. Revisa el caso con tu contador o
especialista antes de presentar movimientos ante la autoridad.
```

### 13.3 差异提示

```text
Encontramos una diferencia

Factor registrado: 1.0490
Factor calculado: 1.0493
Diferencia: 0.0003

Posible causa: el cálculo usa 12 días de vacaciones, 15 días de aguinaldo
y una prima vacacional de 25%. Confirma las prestaciones contractuales y
el año de servicio aplicable.
```

### 13.4 人工复核提示

```text
Requiere revisión profesional

Este registro indica salario variable o mixto. LaboraFacil no emite una
determinación final para este supuesto en la versión actual.
```

### 13.5 Beta CTA

```text
¿Revisas nóminas de varias empresas?

Estamos probando una versión para despachos con historial, recordatorios
y reportes de diferencias. Solicita acceso Beta y cuéntanos cómo realizas
esta revisión hoy.

CTA: Solicitar acceso Beta
```

---

## 14. 给开发执行者的约束

1. 本文档是产品规格，不是法律意见；
2. 任何法律或会计规则不得由开发者自行补全；
3. 未经复核的新规则必须标记为草稿，不能进入生产计算；
4. 不得恢复闰年 366 分母逻辑；
5. 不得用 `Number.EPSILON` 替代十进制财务计算；
6. 不得让前端用户修改订阅等级、角色或额度；
7. V0 不得上传或保存原始 Excel；
8. 不得收集完成核心计算所不需要的个人数据；
9. 不得生成年度重复 SEO 页或批量 AI 薄内容；
10. 不得使用“官方”“保证合规”“100% 准确”“避免所有罚款”等承诺；
11. 所有计算结果必须包含输入摘要、公式、警告、来源和规则版本；
12. 在专业复核、隐私检查和最低验收标准完成前不得公开收费。

---

## 15. 最终产品决策

LaboraFacil 的第一目标不是成为另一个庞大的墨西哥薪资平台，而是证明一个非常具体的价值：

> **会计师愿意反复使用一个独立工具，批量发现 Factor de Integración 和固定部分 SBC 的差异，并愿意为保存、导出和提醒付费。**

如果这个价值成立，再围绕会计师的真实工作流扩建 SaaS；如果不成立，应尽早停止，而不是依靠更多文章、更多功能或更多低意向流量掩盖问题。

对于一个人运营的项目，这个收窄版本技术上可控、隐私负担更低、商业验证更直接，也更可能通过专业可信度而不是内容数量获得长期 SEO 流量。

---

## 附录 A：SEMrush 原始关键词数据与页面映射

### A.1 数据说明

- 数据来源：**SEMrush**（由项目方确认）；
- 搜索量、KD、CPC：保留原项目提供值；
- CPC 币种：原始记录使用 `$`，正式数据台账需要补录具体币种；
- 待补元数据：SEMrush 数据库地区、桌面/移动设备、导出日期；
- 使用原则：这些词全部可以进入网站内容规划，但相同搜索意图必须合并，不为每个词生成独立 URL；
- 搜索量不能简单相加，因为近义词可能共享用户、SERP 和 SEMrush 估算样本；
- 年份词放在常青 URL 的当前年份标题、正文更新区或历史对照区中，不能制造内容近似的年度页面；
- 原始数据中的“2024 闰年”只代表搜索需求，不代表计算公式应采用 366 分母。

### A.2 集群一：年假与法定福利

**目标页面：** `/dias-de-vacaciones-mexico`  
**上线阶段：** P1，在 Factor/SBC 核心工具完成后上线  
**页面作用：** 获取上层流量，通过计算结果和会计师工作场景向 Factor 工具导流

| 关键词 | 月搜索量 | KD | CPC | 建议位置 |
|---|---:|---:|---:|---|
| `dias de vacaciones por año` | 49,500 | 27 | $0.01 | Title、H1、计算器说明 |
| `dias de vacaciones` | 22,200 | 29 | $0.43 | Title、首段、表格 |
| `cuantos dias de vacaciones son por año` | 4,400 | 29 | $0.01 | H2、简短答案 |
| `cuantos dias de vacaciones tocan por año` | 3,600 | 29 | $0.01 | 正文同义表达 |
| `cuantos dias corresponden de vacaciones por año` | 320 | 26 | $0.01 | FAQ/正文 |
| `cuantos dias por año son de vacaciones` | 210 | 28 | $0.00 | FAQ/正文 |
| `dias de vacaciones de ley` | 210 | 27 | $0.01 | 法律依据 H2 |
| `dias de vacaciones por año 2024` | 3,600 | 24 | $0.01 | 历史说明区 |
| `dias de vacaciones 2025` | 1,300 | 26 | $0.01 | 历史说明区 |
| `dias de vacaciones por año 2025` | 390 | 28 | $0.00 | 历史说明区 |
| `dias de vacaciones 2024 por ley mexico` | 210 | 23 | $0.00 | 历史说明区 |
| `dias de vacaciones por 5 años` | 1,000 | 29 | $0.00 | 工龄快捷卡/表格 |
| `cuantos dias de vacaciones me tocan por 1 año` | 880 | 24 | $0.01 | 工龄快捷卡/FAQ |
| `cuantos dias de vacaciones por 1 año` | 590 | 27 | $0.01 | 工龄快捷卡/正文 |
| `cuantos dias de vacaciones tocan por 1 año` | 480 | 26 | $0.01 | 工龄快捷卡/正文 |
| `cuantos dias de vacaciones por 4 años` | 390 | 28 | $0.00 | 工龄快捷卡/表格 |
| `dias de vacaciones por 4 años` | 390 | 28 | $0.00 | 工龄快捷卡/表格 |
| `cuantos dias me tocan de vacaciones por 3 años` | 210 | 19 | $0.00 | 工龄快捷卡/FAQ |
| `cuantos dias de vacaciones por 3 años` | 170 | 29 | $0.00 | 工龄快捷卡/表格 |
| `cuantos dias de vacaciones tocan por 3 años` | 170 | 29 | $0.00 | 工龄快捷卡/正文 |
| `dias de vacaciones por 10 años` | 210 | 27 | $0.00 | 工龄快捷卡/表格 |
| `cuantos dias de vacaciones por 2 años` | 170 | 25 | $0.00 | 工龄快捷卡/表格 |
| `cuantos dias de vacaciones tocan por 2 años` | 170 | 25 | $0.00 | 工龄快捷卡/正文 |
| `cuantos dias de vacaciones me tocan por 7 años` | 170 | 29 | $0.00 | 工龄快捷卡/FAQ |
| `cuantos dias de prima vacacional son por ley` | 140 | 22 | $0.02 | Prima H2/FAQ |
| `dias de prima vacacional` | 140 | 28 | $0.00 | Prima H2/正文 |
| `cuantos dias son de prima vacacional` | 110 | 24 | $0.03 | FAQ |
| `calculadora de dias de vacaciones` | 110 | 20 | $0.00 | Title 补充语义/计算器上方 |
| `como calcular los dias de vacaciones` | 90 | 22 | $0.02 | 算例 H2 |

#### 页面实施要求

- 主标题使用自然西班牙语，不把两个高量词机械拼接；
- 首屏直接提供工龄/日期计算器；
- 1、2、3、4、5、7、10 年等长尾词通过同一张互动表和 FAQ 覆盖；
- 2024、2025 等年份词放在“法律变化与历史查询”模块，不创建年度重复页；
- 页面结果加入 B2B 导流：`¿Revisas el factor de varios empleados? Usa el validador Excel.`；
- 年假比例、离职结算等未实现功能不得用关键词文案暗示已经支持。

### A.3 集群二：Factor de Integración 与 IMSS/SBC

**目标页面：** `/factor-de-integracion-imss`  
**上线阶段：** P0，首发核心页  
**页面作用：** 获取会计师、HR 和企业主的高意向流量并推动批量校验

| 关键词 | 月搜索量 | KD | CPC | 建议位置 |
|---|---:|---:|---:|---|
| `factor de integracion 2026` | 8,100 | 26 | $2.00 | Title、首段、更新时间 |
| `factor de integracion 2025` | 8,100 | 28 | $0.33 | 历史对照区 |
| `factor de integracion` | 1,900 | 15 | $0.00 | H1、定义、工具标签 |
| `factor de integracion 2025 imss` | 1,600 | 28 | $0.33 | 历史对照/IMSS 模块 |
| `factor de integracion 2026 imss` | 590 | 25 | $0.33 | Title/IMSS 模块 |
| `factor de integracion imss` | 590 | 26 | $0.33 | H1、正文、面包屑 |
| `factores de integracion imss 2026` | 480 | 22 | $0.33 | 表格和正文复数表达 |
| `factor de integracion imss 2025` | 210 | 25 | $0.33 | 历史对照区 |
| `factores de integracion imss 2025` | 880 | 25 | $0.33 | 历史对照表 |
| `factor de integracion 2024` | 5,400 | 26 | $0.00 | 历史档案区 |
| `factor de integracion imss 2024` | 390 | 24 | $0.00 | 历史档案区 |
| `factores de integracion de salario` | 110 | 24 | $0.00 | 定义/相关术语 |
| `calculo de factor de integracion` | 90 | 23 | $0.33 | 公式 H2 |
| `calcular factor de integracion` | 70 | 20 | $0.33 | 计算器 CTA/正文 |

#### 页面实施要求

- 当前年份 2026 可以进入 Title 和首段，URL 保持常青；
- 2024/2025 关键词放进历史查询模块，但不能声称 2024 因闰年使用 366 分母；
- 首屏同时满足“查公式”和“立即计算”两种意图；
- 在结果区突出 Excel 批量校验，这是该页面的商业转化点；
- 对 `IMSS`、`SBC`、`salario` 相关内容说明自动计算边界；
- CPC 较高的词优先用于转化测试，但不能仅凭 CPC 判断实际购买意愿。

### A.4 集群三：Factor 与年假对照表

**目标页面：** `/tabla-factor-de-integracion`  
**上线阶段：** P0  
**页面作用：** 被收藏、引用、下载，并向 Excel 校验器导流

| 关键词 | 月搜索量 | KD | CPC | 建议位置 |
|---|---:|---:|---:|---|
| `tabla de dias de vacaciones` | 1,600 | 27 | $0.01 | 页面副标题/联合表模块 |
| `tabla de factor de integracion` | 480 | 21 | $0.00 | Title、H1 |
| `tabla de factor de integracion 2026` | 320 | 25 | $0.33 | Title、更新时间、表头 |
| `tabla de factor de integracion 2025` | 390 | 26 | $0.33 | 历史 Tab |
| `tabla de dias de vacaciones 2024` | 590 | 22 | $0.00 | 历史 Tab |
| `tabla factor de integracion 2025` | 140 | 24 | $0.00 | 历史 Tab |
| `factor de integracion 2023` | 8,100 | 20 | $0.00 | 历史档案区 |
| `factor de integracion imss 2023` | 2,400 | 19 | $0.00 | 历史档案区 |
| `nuevo factor de integracion imss 2023` | 1,900 | 18 | $0.00 | 2023 改革说明 |
| `factores de integracion imss 2023` | 1,000 | 14 | $0.00 | 2023 对照表 |
| `tabla factor de integracion 2023` | 320 | 21 | $0.00 | 历史 Tab |
| `nuevos dias de vacaciones 2023` | 720 | 25 | $0.01 | 改革说明/内部链接 |
| `tabulador de dias de vacaciones por año` | 390 | 23 | $0.01 | 下载模块/表格说明 |
| `dias de vacaciones tabla` | 110 | 19 | $0.00 | 正文自然变体 |

#### 页面实施要求

- 页面名称使用 `Tabla de referencia`，不能称为 `Tabla Oficial`；
- 默认展示当前规则，历史年份通过同页 Tab/折叠区展示；
- 2023 搜索量较高，可以制作有实质内容的改革前后对照，但必须注明适用期间和来源；
- 对照表、CSV 下载和 Excel 模板应来自同一版本化规则，避免数值不一致；
- 页面首屏提供“按自定义福利重新计算”，不能让用户误以为所有员工都只适用法定最低福利。

### A.5 集群四：计算指南与法律问题

**目标页面：** `/como-calcular-factor-de-integracion`  
**上线阶段：** P1  
**页面作用：** 建立专业可信度，承接教程型查询并向计算器导流

| 关键词 | 月搜索量 | KD | CPC | 建议位置 |
|---|---:|---:|---:|---|
| `como calcular el factor de integracion` | 320 | 23 | $0.15 | Title、H1 |
| `como se calcula el factor de integracion` | 320 | 22 | $0.15 | 首段、步骤标题 |
| `que es el factor de integracion` | 110 | 23 | $0.00 | 定义 H2 |
| `como sacar el factor de integracion` | 210 | 22 | $0.00 | 步骤/正文自然表达 |
| `como se saca el factor de integracion` | 70 | 22 | $0.00 | FAQ/正文自然表达 |
| `el día de descanso se cuenta como vacaciones` | 320 | 27 | $0.00 | 专业审核后的 FAQ |
| `los dias de descanso cuentan como vacaciones` | 210 | 25 | $0.00 | 同一 FAQ 的自然表达 |
| `dias proporcionales de vacaciones` | 110 | 17 | $0.00 | 独立说明或未来专页；V0 标注未计算 |
| `dias a cuenta de vacaciones imss` | 110 | 29 | $0.00 | 专业审核后的 FAQ |

#### 页面实施要求

- 提供至少两个完整算例和一个“需人工复核”的反例；
- 教程页解释过程，主工具页负责交互计算，两页避免大段重复；
- FAQ 先满足用户理解，不以富媒体结果为目标；
- `dias proporcionales de vacaciones` 在功能未开发时只能做概念解释和边界提示；
- 休息日、IMSS 和比例年假等法律问答必须由当地专业人士逐条审核。

### A.6 关键词到页面的总体规则

```text
年假通用词、工龄长尾词
        → /dias-de-vacaciones-mexico

Factor 当前年份、IMSS、计算器词
        → /factor-de-integracion-imss

Tabla、2023 改革、历史对照词
        → /tabla-factor-de-integracion

Cómo、qué es、争议问答词
        → /como-calcular-factor-de-integracion
```

一个关键词可以在多个页面中作为自然上下文出现，但只能指定一个主目标页。内部链接使用描述性锚文本，不在全站重复同一组精确匹配锚文本。
