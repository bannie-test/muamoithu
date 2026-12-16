# Azure Cloud Engineer – Tài liệu học & ôn thi (AZ-900 → AZ-104)

Cập nhật: Dec 5, 2026

## Lộ trình chứng chỉ

Với vai trò Cloud Engineer trên Azure, lộ trình chuẩn là **AZ-900 (Azure Fundamentals) → AZ-104 (Azure Administrator Associate)**. AZ-104 là chứng chỉ "core" mà nhà tuyển dụng tìm cho vị trí Cloud Engineer; AZ-900 không bắt buộc nhưng giúp xây nền tảng thuật ngữ.

| Exam | Certification | Level | Đối tượng | Nội dung chính (skill weight, approximate) |
| --- | --- | --- | --- | --- |
| AZ-900 | Microsoft Certified: Azure Fundamentals | Fundamentals | Người mới với cloud | Cloud Concepts 25–30% · Azure Architecture & Services 35–40% · Management & Governance 30–35% |
| AZ-104 | Microsoft Certified: Azure Administrator Associate | Associate | Cloud Engineer / SysAdmin | Identity & Governance 20–25% · Storage 15–20% · Compute 20–25% · Networking 15–20% · Monitor & Maintain 10–15% |
| AZ-305 | Azure Solutions Architect Expert | Expert (cần AZ-104) | Bước tiếp theo sau AZ-104 | Design identity, data storage, business continuity, infrastructure |
| AZ-400 | DevOps Engineer Expert | Expert (cần AZ-104 hoặc AZ-204) | Hướng DevOps | CI/CD, IaC, source control, monitoring |

**Format thi (chung):** khoảng 40–60 câu, thời gian \~100–120 phút, passing score **700/1000**. Dạng câu: multiple choice, multiple select, drag-and-drop, hot area, case study, yes/no series. AZ-104 thi theo hình thức **open book**: được mở Microsoft Learn trong lúc thi (chậm, chỉ dùng tra cứu nhanh).

**Hiệu lực:** Fundamentals không hết hạn. Associate/Expert hết hạn sau 1 năm, gia hạn **miễn phí** bằng renewal assessment online trên Microsoft Learn.

**Lưu ý:** Microsoft cập nhật skills outline định kỳ. Trước khi học, mở trang **Study guide** chính thức của từng exam trên learn.microsoft.com để đối chiếu tỷ trọng và nội dung mới nhất; con số trong tài liệu này là approximate.

## AZ-900 · Phần 1: Cloud Concepts

Cloud computing là việc thuê tài nguyên compute, storage, networking qua Internet và trả tiền theo mức dùng (**consumption-based model**, pay-as-you-go), thay vì tự mua và vận hành datacenter.

### Cloud models

| Model | Định nghĩa | Khi nào dùng |
| --- | --- | --- |
| Public cloud | Hạ tầng do provider (Microsoft) sở hữu, chia sẻ cho nhiều khách hàng | Không cần CapEx, scale nhanh |
| Private cloud | Hạ tầng dành riêng cho một tổ chức, on-premises hoặc hosted | Yêu cầu compliance/kiểm soát cao |
| Hybrid cloud | Kết hợp public + private, kết nối với nhau | Giữ dữ liệu nhạy cảm on-prem, burst lên cloud |
| Multi-cloud | Dùng nhiều public cloud provider | Tránh vendor lock-in; quản lý bằng **Azure Arc** |

**Azure Arc**: quản lý server, Kubernetes, data services ngoài Azure (on-prem, AWS, GCP) như thể chúng là Azure resource. **Azure VMware Solution**: chạy VMware workload trên Azure.

### CapEx vs OpEx

- **CapEx (Capital Expenditure)**: chi phí trả trước cho tài sản vật lý (server, datacenter). Khấu hao theo thời gian.
- **OpEx (Operational Expenditure)**: chi phí trả theo dịch vụ/sử dụng. Cloud chủ yếu là OpEx.

### Benefits of cloud (hay ra thi)

- **High availability**: dịch vụ luôn sẵn sàng, đo bằng **SLA** (ví dụ 99.9%, 99.99%).
- **Scalability**: tăng/giảm tài nguyên theo nhu cầu. **Vertical scaling** (scale up/down: thêm CPU/RAM) vs **Horizontal scaling** (scale out/in: thêm/bớt instance).
- **Elasticity**: scale **tự động** theo tải (autoscale).
- **Reliability**: khả năng phục hồi sau sự cố; Azure có nhiều region để thiết kế resilient.
- **Predictability**: performance predictability (autoscale, load balancing) và cost predictability (**Pricing calculator**, **TCO calculator**).
- **Security & Governance**: policies, templates, compliance có sẵn.
- **Manageability**: management **of** the cloud (autoscale, monitoring) và management **in** the cloud (portal, CLI, PowerShell, API).

### Cloud service types & Shared Responsibility Model

| Service type | Bạn quản lý | Provider quản lý | Ví dụ Azure |
| --- | --- | --- | --- |
| IaaS | OS, runtime, app, data, config | Physical hardware, network, datacenter | Azure Virtual Machines |
| PaaS | App, data | OS, runtime, patching, hardware | Azure App Service, Azure SQL Database |
| SaaS | Data, devices, accounts/identities | Gần như toàn bộ | Microsoft 365, Dynamics 365 |
| Serverless | Code | Toàn bộ hạ tầng, scale tự động | Azure Functions, Logic Apps |

Nguyên tắc nhớ: trong **mọi** mô hình, khách hàng luôn chịu trách nhiệm về **data, devices, accounts và identities**. Provider luôn chịu trách nhiệm **physical datacenter, physical network, physical hosts**.

## AZ-900 · Phần 2: Azure Architecture & Services

Đây là phần nặng nhất của AZ-900 (35–40%): cần nắm cấu trúc vật lý, cấu trúc quản lý và các service chính.

### Physical infrastructure

- **Region**: khu vực địa lý chứa ít nhất một datacenter, kết nối mạng độ trễ thấp. Một số service chỉ có ở một số region.
- **Availability Zone (AZ)**: các datacenter tách biệt vật lý trong một region (nguồn điện, làm mát, mạng riêng). Tối thiểu 3 zones ở region hỗ trợ. **Zonal service** (gắn vào 1 zone, ví dụ VM) vs **Zone-redundant service** (tự nhân bản qua zones, ví dụ ZRS storage).
- **Region pair**: hai region cùng geography, cách nhau ≥ 300 miles; update lần lượt từng region; ưu tiên khôi phục một region trong cặp khi sự cố lớn.
- **Sovereign regions**: Azure Government (US), Azure China (vận hành bởi 21Vianet).

### Management hierarchy (từ trên xuống)

1. **Management groups**: gom nhiều subscription, áp policy/RBAC kế thừa xuống dưới. Tối đa 6 cấp (không tính root).
2. **Subscriptions**: đơn vị billing và access boundary. Một account có nhiều subscription.
3. **Resource groups**: container logic chứa resource. Mỗi resource thuộc đúng **một** RG; RG không lồng nhau; xóa RG = xóa toàn bộ resource bên trong.
4. **Resources**: VM, storage account, VNet…

### Compute

| Service | Mô tả | Từ khóa nhận diện trong đề |
| --- | --- | --- |
| Virtual Machines | IaaS, toàn quyền OS | "full control", "custom software", "lift-and-shift" |
| VM Scale Sets | Nhóm VM giống nhau, autoscale | "load-balanced identical VMs" |
| Availability Sets | Phân VM qua **Fault domains** (rack/nguồn) và **Update domains** (bảo trì) | "protect from rack failure" |
| Azure Virtual Desktop | Desktop/app Windows trên cloud | "VDI", "remote desktop" |
| Azure Container Instances (ACI) | Chạy container nhanh, không cần orchestrator | "run a container quickly" |
| Azure Container Apps | Container serverless, có autoscale | "microservices serverless" |
| Azure Kubernetes Service (AKS) | Managed Kubernetes | "orchestration", "Kubernetes" |
| Azure Functions | Serverless, event-driven, trả theo execution | "run code on trigger" |
| Azure App Service | PaaS host web app, API, mobile backend | "host web app without managing servers" |

### Networking

- **Virtual Network (VNet)**: mạng riêng trong Azure; chia **subnets**. **VNet peering** nối hai VNet (kể cả khác region = global peering) qua backbone Microsoft.
- **VPN Gateway**: kết nối on-prem ↔ Azure qua Internet có mã hóa (site-to-site, point-to-site).
- **ExpressRoute**: kết nối riêng (private), không qua Internet, băng thông cao, độ trễ ổn định.
- **Azure DNS**: host DNS domain trên Azure.
- Endpoint: **public endpoint** (có public IP) vs **private endpoint** (IP private trong VNet cho PaaS service).

### Storage

- **Storage account**: namespace duy nhất chứa dữ liệu. Services: **Blob** (object), **Files** (SMB/NFS share), **Queue** (message), **Table** (NoSQL key-value), **Disk** (managed disk cho VM).
- **Access tiers** (Blob): **Hot** (truy cập thường xuyên) → **Cool** (≥ 30 ngày) → **Cold** (≥ 90 ngày) → **Archive** (≥ 180 ngày, offline, phải rehydrate mới đọc được).
- **Redundancy**: LRS (3 bản trong 1 datacenter) · ZRS (3 zones) · GRS (LRS + bản sao sang region pair) · GZRS (ZRS + region pair). Thêm **RA-** (RA-GRS, RA-GZRS) = đọc được ở region phụ.
- **Migration**: **Azure Migrate** (đánh giá + migrate server/DB), **Azure Data Box** (thiết bị vật lý chuyển dữ liệu lớn, offline), **AzCopy** (CLI copy blob/file), **Azure Storage Explorer** (GUI), **Azure File Sync** (đồng bộ Windows file server với Azure Files).

### Identity, Access & Security

- **Microsoft Entra ID** (trước đây là Azure Active Directory): cloud identity service — authentication, SSO, app management. **Entra Connect** đồng bộ AD on-prem lên Entra ID. **Entra Domain Services**: managed domain (LDAP, Kerberos, Group Policy) không cần tự chạy domain controller.
- **Authentication** (xác thực bạn là ai) vs **Authorization** (bạn được làm gì).
- **MFA**, **Passwordless** (Windows Hello for Business, Microsoft Authenticator, FIDO2), **SSO**.
- **External identities**: B2B collaboration (mời guest), Azure AD B2C / Entra External ID (identity cho khách hàng của app).
- **Conditional Access**: rule "if-then" dựa trên user, location, device, risk để cho phép/chặn/yêu cầu MFA.
- **Azure RBAC**: gán role (Owner, Contributor, Reader, User Access Administrator…) cho security principal tại một **scope** (MG / subscription / RG / resource); kế thừa xuống dưới.
- **Zero Trust**: "never trust, always verify" — verify explicitly, least privilege, assume breach.
- **Defense-in-depth**: 7 lớp — Physical security → Identity & access → Perimeter → Network → Compute → Application → Data.
- **Microsoft Defender for Cloud**: CSPM + workload protection, secure score, khuyến nghị bảo mật cho Azure, hybrid, multi-cloud.

## AZ-900 · Phần 3: Management & Governance

Phần này hỏi nhiều câu dạng "tool nào làm việc X" — học thuộc bảng dưới là nắm được phần lớn điểm.

### Cost management

- Yếu tố ảnh hưởng chi phí: resource type, consumption, region, **bandwidth** (data **ingress miễn phí**, **egress tính phí**), reserved instances, maintenance.
- **Pricing calculator**: ước tính chi phí service **trên Azure** trước khi deploy.
- **TCO calculator**: so sánh chi phí **on-premises vs Azure**.
- **Microsoft Cost Management**: theo dõi chi tiêu thực tế, tạo **budgets** và alerts.
- **Tags**: gắn metadata (name:value) lên resource để phân loại chi phí, owner, environment. Tags **không** kế thừa tự động từ RG (cần Azure Policy để ép).
- Tiết kiệm: **Reservations** (cam kết 1 hoặc 3 năm), **Savings plan**, **Azure Hybrid Benefit** (dùng lại license Windows Server/SQL Server), **Spot VMs** (giá rẻ, có thể bị thu hồi).

### Governance & compliance — chọn đúng tool

| Tool | Dùng để | Mẹo phân biệt |
| --- | --- | --- |
| Microsoft Purview | Data governance, phân loại và theo dõi dữ liệu (data map, compliance) | "Dữ liệu nằm ở đâu, nhạy cảm không" |
| Azure Policy | Tạo rule ép buộc/đánh giá cấu hình resource (vd: chỉ cho deploy ở Southeast Asia) | Kiểm soát **cấu hình resource**, không phải quyền user |
| Initiative | Nhóm nhiều policy definitions thành một bộ | "Policy set" |
| Azure RBAC | Kiểm soát **ai** được làm **gì** | Kiểm soát **quyền user** |
| Resource locks | Chặn xóa/sửa nhầm: **CanNotDelete** (Delete) hoặc **ReadOnly** | Áp dụng cả với Owner; phải gỡ lock trước khi xóa |
| Service Trust Portal | Tài liệu compliance, audit report của Microsoft | "Báo cáo ISO/SOC của Microsoft" |

### Tools quản lý & deploy

- **Azure portal** (GUI) · **Azure Cloud Shell** (shell trên browser, có sẵn Bash/PowerShell) · **Azure CLI** (`az ...`) · **Azure PowerShell** (`New-AzVM ...`).
- **Azure Resource Manager (ARM)**: lớp deployment & management của Azure; mọi request (portal, CLI, API) đều đi qua ARM.
- **Infrastructure as Code (IaC)**: **ARM templates** (JSON, declarative), **Bicep** (cú pháp gọn hơn, compile ra ARM JSON), Terraform (third-party).
- **Azure Arc**: mở rộng quản lý Azure ra resource ngoài Azure.

### Monitoring

- **Azure Advisor**: khuyến nghị cá nhân hóa theo 5 nhóm — Reliability, Security, Performance, Operational Excellence, Cost.
- **Azure Service Health**: gồm **Azure Status** (tình trạng toàn cầu), **Service Health** (sự cố ảnh hưởng tới subscription của bạn), **Resource Health** (tình trạng từng resource).
- **Azure Monitor**: thu thập metrics và logs; **Log Analytics** (query bằng KQL), **Alerts**, **Application Insights** (APM cho app).

## AZ-104 · Domain 1: Manage Azure Identities & Governance (20–25%)

AZ-104 hỏi sâu hơn AZ-900: không chỉ "là gì" mà "cấu hình thế nào, ở scope nào, cần quyền gì".

### Microsoft Entra ID: users & groups

- **User types**: Member (nội bộ tenant) vs Guest (B2B, mời từ bên ngoài). **Bulk create/invite** bằng file CSV.
- **Group types**: **Security group** (gán quyền) vs **Microsoft 365 group** (email, Teams, SharePoint chung).
- **Membership types**: **Assigned** (thủ công), **Dynamic user**, **Dynamic device** (rule theo thuộc tính, ví dụ `user.department -eq "IT"`). Dynamic group cần license **Entra ID P1**.
- **Administrative Units (AU)**: giới hạn phạm vi admin (vd: helpdesk chỉ reset password cho user phòng Hà Nội).
- **SSPR (Self-Service Password Reset)**: user tự reset password; cấu hình số phương thức xác thực, áp cho None / Selected group / All.
- **Licenses**: gán license theo user hoặc **group-based licensing**. Thứ hạng: Free < P1 (Conditional Access, dynamic groups) < P2 (**Identity Protection**, **PIM**).
- **Device identity**: Entra registered (BYOD), Entra joined (thiết bị công ty, cloud-only), Hybrid joined (AD on-prem + Entra).

### Azure RBAC — điểm dễ mất điểm

- **Role assignment = security principal + role definition + scope**.
- Built-in roles cần nhớ: **Owner** (full + gán quyền), **Contributor** (full nhưng **không** gán quyền), **Reader** (chỉ xem), **User Access Administrator** (chỉ quản lý quyền). Ngoài ra role theo service: Virtual Machine Contributor, Storage Blob Data Reader, Network Contributor…
- **Azure RBAC roles ≠ Entra ID roles**: Entra roles (Global Administrator, User Administrator, Billing Administrator…) quản lý **tenant/identity**; Azure roles quản lý **Azure resources**. Global Admin có thể "elevate access" để thành User Access Administrator ở root scope.
- **Custom role**: định nghĩa bằng JSON với `Actions`, `NotActions`, `DataActions`, `NotDataActions`, `AssignableScopes`.
- **Deny assignments** thắng allow. Quyền hiệu lực = tổng các role assignment (additive).
- Kiểm tra quyền: **Access control (IAM) → Check access**.

### Subscriptions & governance

- **Azure Policy**: effect hay gặp — **Deny**, **Audit**, **Append**, **Modify** (vd: thêm tag), **DeployIfNotExists**, **AuditIfNotExists**, **Disabled**. Resource cũ không tuân thủ → dùng **remediation task** (cho Modify/DeployIfNotExists, cần managed identity).
- **Resource locks**: kế thừa từ scope cha; lock hạn chế nhất thắng. ReadOnly trên storage account có thể chặn cả việc list keys.
- **Tags**: tối đa 50 tag/resource; dùng Policy "Inherit a tag from the resource group" để kế thừa.
- **Move resources**: có thể move giữa RG/subscription; location của resource **không đổi**; cả RG nguồn và đích bị khóa ghi trong lúc move. Không phải resource nào cũng move được.
- **Cost management**: budgets + **action groups** để gửi email/chạy automation khi chạm ngưỡng.
- **Management groups**: gán policy/RBAC một lần cho nhiều subscription.

## AZ-104 · Domain 2: Implement & Manage Storage (15–20%)

Trọng tâm: chọn đúng loại storage account, redundancy, cách cấp quyền truy cập và các tính năng bảo vệ dữ liệu.

### Storage account types

| Type | Performance | Hỗ trợ | Ghi chú |
| --- | --- | --- | --- |
| Standard general-purpose v2 | Standard (HDD) | Blob, Files, Queue, Table | Mặc định, dùng cho đa số trường hợp; hỗ trợ mọi redundancy |
| Premium block blobs | Premium (SSD) | Block blob, append blob | Low latency, giao dịch nhiều |
| Premium file shares | Premium (SSD) | Azure Files | SMB + NFS |
| Premium page blobs | Premium (SSD) | Page blob | Premium chỉ hỗ trợ LRS/ZRS |

- Tên storage account: 3–24 ký tự, chữ thường + số, **duy nhất toàn cầu**.
- Đổi redundancy: LRS ↔ GRS đổi trực tiếp được; sang ZRS cần **conversion** (live migration) hoặc copy thủ công.

### Access & security

- **Access keys**: 2 keys (key1, key2) để rotate không downtime. Full quyền — hạn chế dùng.
- **Shared Access Signature (SAS)**: token giới hạn quyền + thời hạn + IP + protocol. Loại: **User delegation SAS** (ký bằng Entra credentials — an toàn nhất), **Service SAS**, **Account SAS**.
- **Stored access policy**: gắn SAS vào policy trên container để có thể **thu hồi** SAS bằng cách sửa/xóa policy.
- **Entra ID authorization** cho Blob/Queue: role **Storage Blob Data Owner / Contributor / Reader** (data plane). Lưu ý: role Contributor (management plane) không tự cho quyền đọc data nếu tắt key access.
- **Network**: **Storage firewall** (allow từ VNet/subnet hoặc IP range), **Service endpoint** (traffic đi backbone, public IP của storage vẫn tồn tại), **Private endpoint** (storage có IP private trong VNet).
- **Encryption at rest**: mặc định bằng Microsoft-managed keys; có thể dùng **customer-managed keys** trong **Azure Key Vault**.

### Blob storage

- Blob types: **Block** (file thường), **Append** (log), **Page** (VHD disk).
- **Lifecycle management**: rule tự chuyển tier (Hot → Cool → Cold → Archive) hoặc xóa theo số ngày kể từ lần sửa/lần truy cập cuối.
- **Object replication**: copy blob bất đồng bộ giữa hai storage account (cần bật **versioning** + **change feed**).
- Data protection: **Soft delete** (blob, container, file share), **Versioning**, **Point-in-time restore**, **Immutable storage** (WORM: time-based retention, legal hold).

### Azure Files

- File share qua **SMB** (port **445** — hay bị ISP chặn) hoặc **NFS**. Mount trên Windows/Linux/macOS.
- **Share snapshots**: bản chụp read-only của share.
- **Azure File Sync**: thành phần — **Storage Sync Service** → **Sync group** → **Cloud endpoint** (1 Azure file share) + **Server endpoint** (đường dẫn trên Windows Server đã cài agent). **Cloud tiering**: giữ file nóng ở local, file ít dùng chỉ để pointer.
- Identity-based auth cho SMB: AD DS on-prem, Entra Domain Services, Entra Kerberos.

### Tools

- **AzCopy**: `azcopy copy '<source>' '<dest>?<SAS>' --recursive` — copy nhanh, hỗ trợ sync.
- **Azure Storage Explorer**: GUI quản lý blob/file/queue/table.
- **Azure Import/Export** và **Data Box**: chuyển dữ liệu lớn offline.

## AZ-104 · Domain 3: Deploy & Manage Azure Compute Resources (20–25%)

Domain này có nhiều câu thực hành: đọc ARM template/Bicep, chọn cách đạt SLA, xử lý resize VM, cấu hình App Service và container.

### Infrastructure as Code

- **ARM template** cấu trúc: `$schema`, `contentVersion`, `parameters`, `variables`, `resources`, `outputs`. Đề hay hỏi sửa parameter hoặc thêm `dependsOn`.
- **Bicep**: `az deployment group create --resource-group RG1 --template-file main.bicep`. Chuyển đổi: `az bicep decompile` (JSON → Bicep), `az bicep build` (Bicep → JSON).
- **Deployment modes**: **Incremental** (mặc định — giữ resource không có trong template) vs **Complete** (xóa resource trong RG không có trong template).
- Export template từ resource group hoặc từ deployment history.

### Virtual Machines

| Lựa chọn | SLA (approximate) | Bảo vệ khỏi |
| --- | --- | --- |
| Single VM + Premium SSD | 99.9% | — |
| Availability Set (≥ 2 VM) | 99.95% | Lỗi rack, bảo trì (fault/update domains) |
| Availability Zones (≥ 2 VM ở 2 zone) | 99.99% | Mất cả một datacenter |

- **VM sizes**: B (burstable), D (general purpose), E (memory optimized), F (compute optimized), N (GPU), L (storage optimized). **Resize** có thể cần deallocate nếu size mới không có trên cluster hiện tại.
- **Disks**: OS disk, data disk, temporary disk (mất dữ liệu khi deallocate/redeploy). Loại: Standard HDD, Standard SSD, Premium SSD, Premium SSD v2, Ultra Disk.
- **Azure Disk Encryption** (BitLocker/DM-Crypt, key trong Key Vault) vs **Encryption at host** vs **Server-side encryption** (mặc định).
- **Move VM** sang region khác: **Azure Resource Mover** hoặc Azure Site Recovery. Move sang RG/subscription khác: dùng Move.
- **VM Scale Sets**: Orchestration mode **Uniform** vs **Flexible**; autoscale rules theo metric (CPU > 75% → scale out) hoặc schedule.
- Kết nối: RDP (3389), SSH (22), **Azure Bastion** (RDP/SSH qua browser, không cần public IP trên VM), **Just-in-time VM access** (Defender for Cloud).
- **Custom Script Extension**: chạy script sau deploy; **cloud-init** cho Linux.
- **VM states**: **Stopped** (trong OS — vẫn tính phí compute) vs **Stopped (deallocated)** (portal/CLI — không tính phí compute).

### Containers

- **Azure Container Registry (ACR)**: lưu image. SKU Basic / Standard / Premium (Premium có geo-replication, private endpoint).
- **Azure Container Instances (ACI)**: chạy container đơn lẻ; **container group** = nhiều container cùng host, chia sẻ network/storage (tương tự pod).
- **Azure Container Apps**: serverless container, scale theo HTTP/event (KEDA), có scale-to-zero.

### Azure App Service

- **App Service plan** quyết định region, số instance, size, giá. Tier: Free/Shared (dev) → Basic → **Standard** (autoscale, deployment slots, backup) → Premium → Isolated (App Service Environment, VNet riêng).
- **Deployment slots**: staging slot, **swap** với production (warm-up, zero downtime). Setting có thể đánh dấu **deployment slot setting** (sticky).
- **Scale up** (đổi tier) vs **Scale out** (thêm instance, thủ công hoặc autoscale).
- Custom domain + TLS/SSL certificate, backup, networking (VNet integration, private endpoint).

## AZ-104 · Domain 4: Implement & Manage Virtual Networking (15–20%)

Networking là phần nhiều người trượt nhất: cần hiểu NSG xử lý rule thế nào, peering có transitive không, và chọn load balancer nào.

### VNet & IP

- Address space theo CIDR (vd `10.0.0.0/16`); subnet `10.0.1.0/24`. Azure **giữ 5 IP mỗi subnet** (network, .1 gateway, .2–.3 DNS, broadcast) → /24 còn 251 IP dùng được.
- **Public IP**: SKU **Basic** (đang retire) vs **Standard** (static, zone-redundant, mặc định secure — cần NSG để mở). Allocation: Static / Dynamic.
- **Private IP**: Dynamic (DHCP) hoặc Static gán trên NIC.

### Network Security Group (NSG) & ASG

- Rule gồm: priority (100–4096, **số nhỏ xử lý trước**, khớp là dừng), source, destination, port, protocol, Allow/Deny.
- Default rules: AllowVNetInBound, AllowAzureLoadBalancerInBound, DenyAllInBound (65500)… không xóa được, chỉ override bằng priority thấp hơn.
- Gắn NSG vào **subnet** và/hoặc **NIC**. Inbound: xử lý NSG subnet trước rồi NIC; outbound ngược lại. Phải được Allow ở **cả hai** mới qua.
- **Service tags** (Internet, VirtualNetwork, Storage, AzureLoadBalancer…) thay cho dải IP.
- **Application Security Group (ASG)**: nhóm NIC theo vai trò (WebServers, DbServers) và dùng làm source/destination trong rule.
- Công cụ debug: **Network Watcher** → **IP flow verify** (packet bị rule nào chặn), **Effective security rules**, **Next hop**, **Connection troubleshoot**, **NSG/VNet flow logs**.

### Kết nối VNet

- **VNet peering**: không chồng address space; **không transitive** (A↔B, B↔C thì A không tới C). Giải pháp: peering trực tiếp, hoặc hub-spoke với NVA/Azure Firewall + UDR, hoặc **gateway transit** ("Allow gateway transit" trên hub, "Use remote gateways" trên spoke).
- **VPN Gateway**: cần subnet tên chính xác **GatewaySubnet** (khuyến nghị /27). Site-to-Site cần **Local Network Gateway** (đại diện thiết bị on-prem) + connection; Point-to-Site cho từng client. VNet-to-VNet cũng được.
- **ExpressRoute**: private circuit qua connectivity provider; có thể kết hợp VPN làm backup.
- **Virtual WAN**: hub-spoke quản lý tập trung cho mạng lớn.

### Routing

- **System routes** mặc định; **User-Defined Routes (UDR)** trong **route table** gắn vào subnet. Next hop type: Virtual appliance, Virtual network gateway, VNet, Internet, None.
- Route chọn theo **longest prefix match**.

### DNS

- **Azure DNS public zone**: host domain public; cần đổi NS record tại registrar.
- **Private DNS zone**: phân giải tên trong VNet; tạo **virtual network link**, bật **auto-registration** để VM tự đăng ký record.
- Record types: A, AAAA, CNAME, MX, TXT, NS, SOA, SRV, PTR.

### Load balancing — chọn đúng service

| Service | Layer | Phạm vi | Chọn khi |
| --- | --- | --- | --- |
| Azure Load Balancer | L4 (TCP/UDP) | Regional | Cân bằng VM, public hoặc internal; cần health probe + backend pool + LB rule |
| Application Gateway | L7 (HTTP/S) | Regional | URL path-based routing, SSL termination, **WAF**, cookie affinity |
| Azure Front Door | L7 | Global | Web app toàn cầu, CDN, WAF, failover giữa region |
| Traffic Manager | DNS-based | Global | Điều hướng theo DNS (priority, weighted, performance, geographic) |

### Truy cập PaaS bảo mật

- **Service endpoint**: bật trên subnet; traffic tới PaaS đi backbone, PaaS vẫn dùng public IP.
- **Private endpoint** (Private Link): NIC có IP private trong VNet trỏ tới PaaS; truy cập được từ on-prem qua VPN/ExpressRoute; cần private DNS zone (vd `privatelink.blob.core.windows.net`).
- **Azure Firewall**: stateful firewall managed, học tên subnet **AzureFirewallSubnet**. **Azure Bastion** cần subnet **AzureBastionSubnet**.

## AZ-104 · Domain 5: Monitor & Maintain Azure Resources (10–15%)

Hai nhóm kiến thức: **Azure Monitor** (metrics, logs, alerts) và **backup/disaster recovery**.

### Azure Monitor

- **Metrics**: số liệu dạng time-series, gần real-time, lưu 93 ngày. Xem bằng **Metrics explorer**.
- **Logs**: lưu trong **Log Analytics workspace**, truy vấn bằng **KQL (Kusto Query Language)**. Ví dụ: `Heartbeat | summarize count() by Computer`, `Event | where EventLevelName == "Error" | take 10`.
- **Activity log**: ghi lại thao tác management plane (ai tạo/xóa/sửa resource), lưu 90 ngày.
- **Diagnostic settings**: đẩy resource logs/metrics tới Log Analytics, Storage account hoặc Event Hub.
- **Azure Monitor Agent (AMA)** + **Data Collection Rules (DCR)**: thu thập log/perf từ VM (thay thế Log Analytics agent cũ).
- **VM insights**, **Container insights**, **Network insights**: dashboard dựng sẵn.

### Alerts

- Alert rule = **scope** (resource) + **condition** (signal: metric, log, activity log) + **action group**.
- **Action group**: notification (email, SMS, push, voice) + action (Azure Function, Logic App, Webhook, Automation runbook, ITSM).
- **Alert processing rules**: tắt thông báo trong maintenance window hoặc gắn action group hàng loạt.
- Severity từ **Sev 0** (Critical) đến **Sev 4** (Verbose).

### Backup & Recovery

| Đặc điểm | Recovery Services vault | Backup vault |
| --- | --- | --- |
| Workload | Azure VM, SQL/SAP HANA in VM, Azure Files, MARS agent (on-prem files) | Azure Disks, Azure Blobs, Azure Database for PostgreSQL, AKS |
| Site Recovery | Có (Azure Site Recovery) | Không |

- **Backup policy**: tần suất (daily/weekly, Enhanced policy cho nhiều lần/ngày) + retention (daily/weekly/monthly/yearly).
- Vault và resource được backup phải **cùng region** (với Azure VM backup).
- Restore VM: tạo VM mới, restore disks, replace existing, hoặc **File Recovery** (mount recovery point để lấy từng file).
- **Soft delete** cho backup data (giữ 14 ngày sau khi xóa), **Cross Region Restore** (vault GRS).
- **Azure Site Recovery (ASR)**: replicate VM sang region khác; **failover**, **test failover** (không ảnh hưởng production), **failback**. Chỉ số: **RPO** (mất tối đa bao nhiêu dữ liệu) và **RTO** (bao lâu phục hồi).
- **Backup reports**, **Backup center / Business Continuity Center**: giám sát tập trung.

## Câu hỏi ôn tập

16 câu theo phong cách đề thật. Tự trả lời trước, rồi mở toggle để xem đáp án và giải thích.

### AZ-900

<details><summary>Q1. Công ty muốn so sánh chi phí chạy datacenter hiện tại với việc chuyển lên Azure. Dùng tool nào? (A) Pricing calculator (B) TCO calculator (C) Cost Management (D) Azure Advisor</summary>

**B — TCO calculator.** Pricing calculator chỉ ước tính chi phí service trên Azure; TCO so sánh on-premises vs Azure.

</details>

<details><summary>Q2. Trong mô hình PaaS, ai chịu trách nhiệm patch OS? (A) Customer (B) Microsoft (C) Cả hai</summary>

**B — Microsoft.** Với PaaS, provider quản lý OS và runtime; customer quản lý app và data.

</details>

<details><summary>Q3. Ứng dụng cần chịu được sự cố mất cả một datacenter trong cùng region. Nên dùng gì? (A) Availability Set (B) Availability Zones (C) Region pair (D) Resource group</summary>

**B — Availability Zones.** Availability Set chỉ bảo vệ mức rack; Region pair dành cho sự cố cả region.

</details>

<details><summary>Q4. Cần ngăn mọi người tạo resource ngoài region Southeast Asia. Dùng gì? (A) RBAC (B) Resource lock (C) Azure Policy (D) Tags</summary>

**C — Azure Policy** với policy "Allowed locations" (effect Deny). RBAC kiểm soát ai làm gì, không kiểm soát thuộc tính resource.

</details>

<details><summary>Q5. Data transfer nào thường miễn phí? (A) Ingress vào Azure (B) Egress ra Internet (C) Giữa hai region</summary>

**A — Ingress.** Egress và traffic giữa region đều tính phí.

</details>

<details><summary>Q6. Service nào cho phép chạy code theo event mà không quản lý server, trả tiền theo số lần chạy? (A) App Service (B) Azure Functions (C) AKS (D) Virtual Machines</summary>

**B — Azure Functions** (serverless, Consumption plan).

</details>


### AZ-104

<details><summary>Q7. User có role Contributor trên subscription nhưng không gán được quyền cho người khác. Role tối thiểu cần thêm là gì?</summary>

**User Access Administrator** (hoặc Owner). Contributor không có quyền `Microsoft.Authorization/*/write`. Nguyên tắc least privilege → chọn User Access Administrator.

</details>

<details><summary>Q8. RG1 có lock ReadOnly. Owner của subscription muốn xóa VM trong RG1. Chuyện gì xảy ra?</summary>

**Bị chặn.** Lock áp dụng cho mọi user kể cả Owner. Phải gỡ lock trước. Lock đặt ở RG được resource bên trong kế thừa.

</details>

<details><summary>Q9. Cần tự động đưa user vào group khi thuộc tính department = "Sales". Cần gì?</summary>

**Dynamic user group** với rule `user.department -eq "Sales"`, yêu cầu license **Entra ID P1** trở lên.

</details>

<details><summary>Q10. Phải cấp cho đối tác quyền đọc một blob container trong 7 ngày và có thể thu hồi bất cứ lúc nào mà không rotate account key. Làm thế nào?</summary>

Tạo **stored access policy** trên container (read, hết hạn 7 ngày) và phát **Service SAS** gắn với policy đó. Thu hồi bằng cách xóa/sửa policy. (User delegation SAS cũng thu hồi được bằng cách revoke user delegation keys.)

</details>

<details><summary>Q11. Dữ liệu log ít khi đọc, cần giữ 7 năm, chi phí lưu trữ thấp nhất, chấp nhận chờ vài giờ khi cần đọc. Chọn access tier nào?</summary>

**Archive tier**, kết hợp **lifecycle management** để tự chuyển tier. Archive cần rehydrate (tới khoảng 15 giờ với standard priority).

</details>

<details><summary>Q12. VNet1 peering VNet2, VNet2 peering VNet3. VM trong VNet1 có ping được VM trong VNet3 không?</summary>

**Không.** Peering không transitive. Cần peering VNet1↔VNet3, hoặc hub-spoke qua NVA/Azure Firewall với UDR.

</details>

<details><summary>Q13. NSG có rule priority 200 Deny port 3389 và rule priority 300 Allow port 3389 từ IP công ty. RDP từ công ty có vào được không?</summary>

**Không.** Rule priority 200 (số nhỏ hơn) khớp trước và dừng xử lý. Đổi Allow xuống priority < 200. Dùng **IP flow verify** để kiểm tra.

</details>

<details><summary>Q14. Web app cần route theo URL path (/images → pool A, /api → pool B) và có WAF, trong một region. Chọn gì?</summary>

**Application Gateway** (L7, path-based routing, WAF, regional). Load Balancer là L4; Front Door là global.

</details>

<details><summary>Q15. Muốn deploy bản mới của App Service, kiểm tra rồi chuyển sang production không downtime. Cần tier tối thiểu và tính năng gì?</summary>

**Standard tier** trở lên + **deployment slots** và **swap**.

</details>

<details><summary>Q16. Backup VM ở East US bằng Recovery Services vault ở West Europe được không?</summary>

**Không.** Vault phải cùng region với VM. Muốn khôi phục ở region khác: bật **Cross Region Restore** (vault GRS) hoặc dùng **Azure Site Recovery**.

</details>


## Kế hoạch học 8 tuần, labs & mẹo thi

Với khoảng 1–2 giờ/ngày: 2 tuần cho AZ-900, 6 tuần cho AZ-104. Nếu đã có kinh nghiệm IT/cloud, có thể bỏ qua AZ-900 và vào thẳng AZ-104.

| Tuần | Exam | Nội dung | Output cuối tuần |
| --- | --- | --- | --- |
| 1 | AZ-900 | Cloud Concepts + Architecture & Services | Làm hết learning path "Azure Fundamentals" phần 1–2 |
| 2 | AZ-900 | Management & Governance + ôn tập | Practice Assessment ≥ 85% → đăng ký thi AZ-900 |
| 3 | AZ-104 | Identity & Governance | Lab 1–3 |
| 4 | AZ-104 | Storage | Lab 4–5 |
| 5 | AZ-104 | Compute | Lab 6–8 |
| 6 | AZ-104 | Networking | Lab 9–11 |
| 7 | AZ-104 | Monitor & Maintain + ôn lại Networking | Lab 12–13 |
| 8 | AZ-104 | Ôn tổng, làm đề, đọc lại phần sai | Practice Assessment ≥ 80% hai lần liên tiếp → thi AZ-104 |

### Labs thực hành (AZ-104)

Tạo **Azure free account** (có credit dùng thử 30 ngày và một số service miễn phí 12 tháng) hoặc dùng sandbox trong Microsoft Learn. Luôn **xóa resource group** sau mỗi lab để không tốn tiền, và đặt **budget alert**.

- [ ] Lab 1: Tạo user, group (assigned + dynamic), mời guest user
- [ ] Lab 2: Gán RBAC role ở scope RG, tạo custom role bằng JSON
- [ ] Lab 3: Tạo Azure Policy "Allowed locations", ép tag bằng Modify + remediation; thêm resource lock
- [ ] Lab 4: Tạo storage account, upload blob, tạo SAS + stored access policy, cấu hình lifecycle rule
- [ ] Lab 5: Tạo Azure file share, mount trên Windows/Linux; bật soft delete, snapshot
- [ ] Lab 6: Deploy VM bằng portal, CLI và Bicep; resize VM; thêm data disk
- [ ] Lab 7: Tạo VM Scale Set có autoscale theo CPU
- [ ] Lab 8: Deploy App Service (Standard), tạo deployment slot và swap; chạy container trên ACI
- [ ] Lab 9: Tạo 2 VNet, peering, test ping; tạo NSG + ASG, test bằng IP flow verify
- [ ] Lab 10: Cấu hình Private DNS zone với auto-registration; tạo UDR qua NVA
- [ ] Lab 11: Public Load Balancer cho 2 VM; Application Gateway path-based routing; Azure Bastion
- [ ] Lab 12: Log Analytics workspace, diagnostic settings, viết 5 câu KQL; tạo metric alert + action group
- [ ] Lab 13: Backup VM bằng Recovery Services vault, restore file; test failover với Site Recovery

### Mẹo làm bài

- Đọc kỹ từ khóa giới hạn: **"minimize cost"**, **"least privilege"**, **"minimize administrative effort"** — thường quyết định đáp án.
- Câu **yes/no series** (cùng một scenario, nhiều giải pháp): không quay lại được sau khi trả lời — đọc chậm.
- **Case study** làm riêng một section; đọc phần Requirements trước rồi mới đọc Environment.
- Open book (AZ-104): chỉ tra cứu khi chắc chắn biết trang cần tìm; đánh dấu (mark for review) và quay lại cuối bài.
- Không bỏ trống câu nào — không trừ điểm khi sai.
- Thi online (Pearson VUE OnVUE): kiểm tra system test trước, phòng trống, bàn sạch, chỉ một màn hình. Có thể chọn thi tại test center.

### Tài nguyên

- **Microsoft Learn** (learn.microsoft.com/credentials): trang mỗi exam có **Study guide**, learning path miễn phí và **Practice Assessment** miễn phí.
- **Exam sandbox** của Microsoft: làm quen giao diện và các dạng câu hỏi.
- **Microsoft Learn AZ-104 labs** (repo GitHub MicrosoftLearning/AZ-104-MicrosoftAzureAdministrator): hướng dẫn lab chính thức.
- **Azure documentation** và **Azure Architecture Center**: tra cứu sâu.
- **Microsoft Virtual Training Days / Cloud Skills Challenge**: đôi khi tặng voucher giảm giá hoặc miễn phí thi Fundamentals.

Lệ phí thi khác nhau theo quốc gia (ở Mỹ khoảng 99 USD cho AZ-900 và 165 USD cho AZ-104, approximate) — xem giá cho Việt Nam khi đăng ký trên trang exam.
