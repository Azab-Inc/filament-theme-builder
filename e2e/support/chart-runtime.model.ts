export type ChartRuntime = {
  config: { type: string }
  data: { labels: unknown[]; datasets: Array<{ label?: string; data: unknown[]; backgroundColor?: string; borderColor?: string; pointBackgroundColor?: string; pointBorderColor?: string; hoverBackgroundColor?: string; hoverBorderColor?: string; borderWidth?: number; tension?: number; fill?: string | boolean }> }
  options: {
    backgroundColor: string; borderColor: string; color: string; borderWidth: number; tension: number; pointRadius: number; pointStyle: string; borderRadius?: number
    plugins: { legend: { labels: { boxWidth: number; borderRadius: number } }; tooltip: { backgroundColor: string; titleColor: string; borderColor: string; cornerRadius: number; borderWidth: number } }
  }
}
