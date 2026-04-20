import { z } from "zod";
import { apiPost } from "../client.js";

export const listCampaignsSchema = z.object({
  state: z.array(z.string()).optional().describe("Состояния кампаний: ON, OFF, SUSPENDED, ACCEPTED, MODERATION (массив)")
});

export async function handleListCampaigns(params: z.infer<typeof listCampaignsSchema>): Promise<string> {
  const selectionCriteria: Record<string, unknown> = {};
  if (params.state && params.state.length > 0) {
    selectionCriteria.States = params.state;
  }

  const data = await apiPost("campaigns", "get", {
    SelectionCriteria: selectionCriteria,
    FieldNames: ["Id", "Name", "Status", "State", "DailyBudget", "StartDate", "Type"],
  });
  return JSON.stringify(data, null, 2);
}

export const getCampaignSchema = z.object({
  campaign_id: z.number().describe("ID рекламной кампании"),
});

export async function handleGetCampaign(params: z.infer<typeof getCampaignSchema>): Promise<string> {
  const data = await apiPost("campaigns", "get", {
    SelectionCriteria: { Ids: [params.campaign_id] },
    FieldNames: ["Id", "Name", "Status", "State", "DailyBudget", "StartDate", "EndDate", "Type", "Statistics"],
  });
  return JSON.stringify(data, null, 2);
}

export const createCampaignSchema = z.object({
  name: z.string().describe("Название кампании"),
  start_date: z.string().describe("Дата начала YYYY-MM-DD"),
  currency: z.string().optional().describe("Валюта: RUB, USD, EUR, KZT, TRY, BYN (по умолчанию RUB)"),
  weekly_budget: z.number().optional().describe("Недельный бюджет в рублях (для автостратегии)"),
  bid_ceiling: z.number().optional().describe("Максимальная ставка за клик (в рублях) — опционально для ограничения"),
  goal_id: z.number().optional().describe("ID цели Метрики для автостратегии"),
  geo: z.array(z.string()).optional().describe("Регионы таргетинга, например [225] — вся Россия"),
});

export async function handleCreateCampaign(params: z.infer<typeof createCampaignSchema>): Promise<string> {
  const campaign: Record<string, unknown> = {
    Name: params.name,
    StartDate: params.start_date,
    ClientInfo: "MCP Server yandex-direct",
    Currency: params.currency ?? "RUB",
    TextCampaign: {
      BiddingStrategy: {
        Search: {
          BiddingStrategyType: "WB_MAXIMUM_CONVERSION_RATE",
          WbMaximumConversionRate: {
            GoalId: params.goal_id,
            WeeklySpendLimit: params.weekly_budget
              ? Math.round(params.weekly_budget * 1000000) // конвертация в микро-единицы
              : 1000000000, // дефолт ~1000₽/неделя если не задан
            BudgetType: "WEEKLY_BUDGET",
            ...(params.bid_ceiling && { BidCeiling: Math.round(params.bid_ceiling * 1000000) }),
          },
        },
        Network: {
          BiddingStrategyType: "SERVING_OFF",
        },
      },
    },
  };

  if (params.geo && params.geo.length > 0) {
    (campaign.TextCampaign as Record<string, unknown>).Geo = params.geo;
  }

  const data = await apiPost("campaigns", "add", {
    Campaigns: [campaign],
  });
  return JSON.stringify(data, null, 2);
}

export const updateCampaignSchema = z.object({
  campaign_id: z.number().describe("ID кампании"),
  name: z.string().optional().describe("Новое название"),
  weekly_budget: z.number().optional().describe("Новый недельный бюджет в рублях"),
  bid_ceiling: z.number().optional().describe("Максимальная ставка за клик в рублях"),
  suspend: z.boolean().optional().describe("true — приостановить кампанию"),
  resume: z.boolean().optional().describe("true — запустить кампанию"),
});

export async function handleUpdateCampaign(params: z.infer<typeof updateCampaignSchema>): Promise<string> {
  // Действия suspend/resume — используют отдельные методы API
  if (params.suspend) {
    const data = await apiPost("campaigns", "suspend", {
      SelectionCriteria: { Ids: [params.campaign_id] },
    });
    return JSON.stringify(data, null, 2);
  }

  if (params.resume) {
    const data = await apiPost("campaigns", "resume", {
      SelectionCriteria: { Ids: [params.campaign_id] },
    });
    return JSON.stringify(data, null, 2);
  }

  // Обновление через update/Campaigns
  const campaign: Record<string, unknown> = { Id: params.campaign_id };
  if (params.name) campaign.Name = params.name;

  const textCampaignUpdate: Record<string, unknown> = {};
  if (params.weekly_budget || params.bid_ceiling) {
    textCampaignUpdate.BiddingStrategy = {
      Search: {
        BiddingStrategyType: "WB_MAXIMUM_CONVERSION_RATE",
        WbMaximumConversionRate: {
          WeeklySpendLimit: Math.round((params.weekly_budget ?? 1000) * 1000000),
          BudgetType: "WEEKLY_BUDGET",
          ...(params.bid_ceiling && { BidCeiling: Math.round(params.bid_ceiling * 1000000) }),
        },
      },
      Network: { BiddingStrategyType: "SERVING_OFF" },
    };
  }

  const updatePayload: Record<string, unknown> = {
    Campaigns: [campaign],
  };
  if (Object.keys(textCampaignUpdate).length > 0) {
    updatePayload.TextCampaignUpdateItems = [{ Id: params.campaign_id, ...textCampaignUpdate }];
  }

  const data = await apiPost("campaigns", "update", updatePayload);
  return JSON.stringify(data, null, 2);
}
