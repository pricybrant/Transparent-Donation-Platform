# 🌟 Transparent Donation Platform

Welcome to a revolutionary Web3 solution for charitable giving! This project builds a transparent donation platform on the Stacks blockchain using Clarity smart contracts. It addresses the real-world problem of donor distrust by providing real-time audits, immutable tracking of funds, and verifiable impact metrics like lives saved or communities helped. Donors can see exactly how their contributions are used, with funds released only upon verified milestones.

## ✨ Features

🔍 Real-time audits of all transactions and fund flows  
💸 Secure donations in STX or tokens, held in escrow until milestones are met  
📊 Impact metrics dashboard showing metrics like "lives saved" or "meals provided"  
✅ Milestone-based fund releases with oracle verification for off-chain proof  
🛡️ Immutable audit trails to prevent fraud and build trust  
🤝 Charity registration and donor verification for accountability  
📈 Governance voting for community oversight on projects  
🚫 Dispute resolution to handle any issues transparently  

## 🛠 How It Works

This platform uses 8 modular Clarity smart contracts to ensure security, transparency, and efficiency. Here's a high-level overview:

### Smart Contracts Overview
1. **UserRegistry**: Registers donors and charities with KYC-like verification (e.g., principal addresses and metadata).  
2. **ProjectFactory**: Allows registered charities to create new donation projects with defined goals, milestones, and impact metrics.  
3. **DonationEscrow**: Handles incoming donations, locks funds in escrow, and tracks total raised per project.  
4. **MilestoneManager**: Defines and verifies project milestones; releases funds incrementally upon approval.  
5. **OracleIntegrator**: Integrates with external oracles to feed off-chain data (e.g., proof of impact like lives saved) onto the blockchain.  
6. **ImpactMetrics**: Stores and updates verifiable metrics on-chain, allowing queries for real-time impact visualization.  
7. **AuditTrail**: Logs every action (donations, releases, updates) immutably for real-time auditing.  
8. **GovernanceDAO**: Enables token holders (e.g., donors) to vote on project approvals, disputes, or platform upgrades.  

**For Donors**  
- Register via UserRegistry.  
- Browse projects created by ProjectFactory.  
- Donate STX/tokens to a project's DonationEscrow contract.  
- Monitor real-time progress via MilestoneManager and ImpactMetrics (e.g., see "50 lives saved" updated via oracle).  
- Vote on governance issues through GovernanceDAO for added trust.  

Boom! Your donation is tracked transparently, with audits available anytime via AuditTrail.  

**For Charities**  
- Register and get verified in UserRegistry.  
- Create a project with milestones (e.g., "Build school: Milestone 1 - Foundation laid").  
- Receive donations in escrow.  
- Submit proof of milestones to OracleIntegrator for verification.  
- Funds auto-release from MilestoneManager upon approval.  
- Update impact metrics (e.g., "100 students educated") for donor visibility.  

That's it! Funds are only accessible when impact is proven.  

**For Auditors/Verifiers**  
- Query AuditTrail for full transaction history.  
- Verify ownership and progress via get-project-details or verify-milestone functions.  
- Use ImpactMetrics to confirm reported outcomes against oracle data.  

Instant, trustless verification for ultimate transparency!