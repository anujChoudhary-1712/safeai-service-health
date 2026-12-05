import input from "../../../data/service-usage.json";
import { report } from "../../../lib/usage";
export function GET() {
  return Response.json(report(input));
}
