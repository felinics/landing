# Does the cloud computer have a public IP? Can I SSH into it or reach it from outside?

Help Center › Cloud computer & workspace · https://memoh.ai/help/cloud-computer/public-ip-ssh

A cloud computer is not assigned a dedicated public IP and exposes no inbound ports, so you cannot SSH into it from outside or reach services running on it directly. Outbound access is unaffected: the agent can browse the web and call external APIs, with traffic leaving through the platform's shared egress.

Day-to-day work does not require SSH. The client provides the following:

- **Terminal and files**: open a terminal in the Bot's workspace panel to run commands, and browse, upload or download files.
- **Desktop**: watch the screen live in the desktop panel and take over the keyboard and mouse at any time.
- **App preview**: the localhost link the agent returns after starting a dev server opens directly in a Memoh tab.

If a service on the cloud computer does need to be reachable from outside, use a tunnel that the cloud computer initiates outbound, such as Cloudflare Tunnel. Keep in mind:

- Once the tunnel address is public, access control and authentication are your responsibility.
- The tunnel goes down whenever the workspace stops.
- This approach suits temporary demos, debugging and personal use. Hosting long-lived public-facing services, or running proxies, VPNs or other tunneling services, is prohibited by the [Terms of Service](https://memoh.ai/legal/terms).
