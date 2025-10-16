import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const sectionTitleMap: { [key: string]: string } = {
  executive_summary: "Executive Summary",
  recommendations: "Recommendations",
  study_overview: "Study Overview",
  respondent_profile: "Respondent Profile",
  regional_outlet_findings: "Regional and Outlet-Level Findings",
  brand_awareness_perception: "Brand Awareness & Perception",
  brand_usage_purchase_behavior: "Brand Usage & Purchase Behavior",
  customer_satisfaction_loyalty: "Customer Satisfaction & Loyalty",
  challenges_improvement_opportunities: "Challenges & Improvement Opportunities",
  outlet_dynamics: "Outlet Dynamics",
  product_stocking_restocking: "Product Stocking & Restocking Behavior",
  supply_methods_barriers: "Supply Methods & Barriers",
  trade_margins_pricing: "Trade Margins & Pricing",
  trade_customer_lifecycle_support: "Trade Customer Lifecycle & Support",
  drivers_of_purchase: "Drivers of Purchase",
  marketing_channels_awareness: "Marketing Channels & Awareness Sources",
  question_analysis: "Question Analysis",
  raw_responses: "Raw Responses",
  full_results: "Full Survey Results",
};

export const reportTypeToSectionsMap: { [key: string]: string[] } = {
  summary: [
    "executive_summary",
    "recommendations",
    "study_overview",
    "respondent_profile",
    "brand_awareness_perception",
    "customer_satisfaction_loyalty",
  ],
  detailed: Object.keys(sectionTitleMap).filter(key => key !== 'raw_responses'), // By default, don't include raw responses
  comparison: [
    "study_overview",
    "respondent_profile",
    "brand_usage_purchase_behavior",
    "customer_satisfaction_loyalty",
    "trade_margins_pricing",
  ],
  trend: [
    "study_overview",
    "brand_awareness_perception",
    "brand_usage_purchase_behavior",
    "customer_satisfaction_loyalty",
    "marketing_channels_awareness",
  ],
};