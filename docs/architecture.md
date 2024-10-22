# Architecture and trust boundaries

This is a fictional municipal training environment. The diagrams describe the default configuration. The HTML, CSV exports and network plan are generated locally from the selected JSON.

```mermaid
flowchart TD
    config["config/lab.json + ordered changes"] --> model["PowerShell plan"]
    model --> reports["CSV rights, network plan and access planner"]
    config -->|explicit apply inside the lab VM| dc["DC01 · 192.168.56.10"]
    subgraph isolated["Internal virtual switch · 192.168.56.0/24 · no gateway"]
      dc --> identity["AD DS + DNS"]
      dc --> services["DHCP · .100–.199 / 8 hours"]
      dc --> shares["SMB + NTFS · 7 shares"]
      pc["PC01 · Windows 11 Pro"] --> dc
      linux["LINUX01 · Ubuntu · .20"] --> dc
    end
```

**Why two operating systems?** Windows sign-in exercises policy and drive mapping. A separate Ubuntu client checks whether the same identity and name resolution work outside Windows.

### One transfer, two permission layers

```mermaid
flowchart LR
    user["fb-bue001"] --> g["FB-G-BUE · global"]
    g --> dl["FB-D-BUE · domain local"]
    dl --> modify["FB-BUE · modify"]
    g --> public["FB-D-Public · domain local"]
    public --> read["FB-Public · read"]
```

The account joins a global group, which belongs to domain-local resource groups. Permissions attach to resource groups. A transfer changes the global membership and logon script. The account ID stays the same. Sign out completely and sign in again before checking results. Revoking group membership does not revoke already open sessions instantly.

| Object | Expected behavior |
|---|---|
| Departmental share H | SMB Change and NTFS Modify for the department |
| Public share P | Read for all participating departments |
| Other departments | No grant through this model |
| New account | Disabled until explicit activation |
| Leaver | Disabled in the Departed OU, lab membership and drive script removed |

### Limits

A single DC also hosts files and DHCP to keep the VM budget small. This is a single point of failure. There is no high availability, production hardening, federation or automatic data migration. The audit checks modeled account placement, mappings and direct lab memberships. It does not enumerate every possible external grant or verify effective SMB rights. Use the client probe for that. Drive letters H and P are reserved in this isolated lab.
