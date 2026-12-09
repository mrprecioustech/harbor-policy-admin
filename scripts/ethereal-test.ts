import { getEmailStatus, sendTransactionalEmail } from "../src/lib/integrations";

async function main() {
  console.log(getEmailStatus());
  const result = await sendTransactionalEmail({
    to: "maria@brightleaf.test",
    subject: "Harbor Ethereal sandbox test",
    html: "<h1>Harbor test</h1><p>This is an Ethereal Email sandbox message.</p>",
    template: "test",
  });
  console.log(result);
  if (result.providerRef) console.log("preview", result.providerRef);
}
main().catch((error) => {
  console.error(error);
  process.exit(1);
});
