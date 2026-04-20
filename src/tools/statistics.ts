import { z } from "zod";
import { apiReport } from "../client.js";

export const getStatisticsSchema = z.object({
  campaign_ids: z.array(z.number()).describe("ID кампаний для отчёта"),
  date_from: z.string().describe("Дата начала в формате YYYY-MM-DD"),
  date_to: z.string().describe("Дата окончания в формате YYYY-MM-DD"),
  report_type: z.enum(["CAMPAIGN_PERFORMANCE_REPORT", "ADGROUP_PERFORMANCE_REPORT", "AD_PERFORMANCE_REPORT"]).optional().describe("Тип отчёта (по умолчанию: ADGROUP_PERFORMANCE_REPORT)"),
  fields: z.array(z.string()).optional().describe("Поля отчёта (по умолчанию: Date, CampaignName, AdGroupName, Impressions, Clicks, Cost, Ctr)"),
});

export async function handleGetStatistics(params: z.infer<typeof getStatisticsSchema>): Promise<string> {
  const rt = params.report_type ?? "ADGROUP_PERFORMANCE_REPORT";
  // Подбираем поля в зависимости от типа отчёта (API валидирует это строго!)
  let fields: string[];
  if (params.fields) {
    fields = params.fields;
  } else if (rt === "CAMPAIGN_PERFORMANCE_REPORT") {
    fields = ["Date", "CampaignName", "Impressions", "Clicks", "Cost", "Ctr", "AvgCpc", "Conversions"];
  } else if (rt === "AD_PERFORMANCE_REPORT") {
    fields = ["Date", "CampaignName", "AdGroupName", "AdTitle", "AdText", "Impressions", "Clicks", "Cost", "Ctr", "Conversions"];
  } else {
    // ADGROUP_PERFORMANCE_REPORT
    fields = ["Date", "CampaignName", "AdGroupName", "Impressions", "Clicks", "Cost", "Ctr", "AvgCpc", "Conversions"];
  }

  const filter: Record<string, unknown>[] = [
    { Field: "CampaignId", Operator: "IN", Values: params.campaign_ids.map(String) },
  ];

  const data = await apiReport({
    SelectionCriteria: {
      DateFrom: params.date_from,
      DateTo: params.date_to,
      Filter: filter,
    },
    FieldNames: fields,
    ReportName: `report_${Date.now()}`,
    ReportType: rt,
    DateRangeType: "CUSTOM_DATE",
    Format: "TSV",
    IncludeVAT: "YES",
  });
  return data;
}
