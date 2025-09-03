;; MilestoneManager Smart Contract
;; This contract manages milestones for donation projects in a transparent donation platform.
;; It handles milestone creation, verification via oracles, fund releases from escrow,
;; and integration with audit trails and impact metrics.
;; Assumes integration with other contracts: ProjectFactory, DonationEscrow, OracleIntegrator, AuditTrail, ImpactMetrics.

;; Constants
(define-constant ERR-UNAUTHORIZED (err u100))
(define-constant ERR-PROJECT-NOT-FOUND (err u101))
(define-constant ERR-MILESTONE-NOT-FOUND (err u102))
(define-constant ERR-INVALID-MILESTONE-STATUS (err u103))
(define-constant ERR-INSUFFICIENT-FUNDS (err u104))
(define-constant ERR-ORACLE-VERIFICATION-FAILED (err u105))
(define-constant ERR-INVALID-PARAMETERS (err u106))
(define-constant ERR-MILESTONE-ALREADY-VERIFIED (err u107))
(define-constant ERR-PROJECT_COMPLETED (err u108))
(define-constant ERR-NOT-PROJECT-OWNER (err u109))
(define-constant ERR-INVALID-RELEASE-PERCENTAGE (err u110))
(define-constant ERR-AUDIT-LOG-FAILED (err u111))
(define-constant ERR-IMPACT-UPDATE-FAILED (err u112))
(define-constant MAX-MILESTONES-PER-PROJECT u10)
(define-constant MAX-DESCRIPTION-LEN u500)
(define-constant MAX-IMPACT-METRIC-LEN u200)

;; Data Variables
(define-data-var contract-owner principal tx-sender)
(define-data-var oracle-address principal 'SP000000000000000000002Q6VF78) ;; Placeholder for OracleIntegrator
(define-data-var escrow-address principal 'SP000000000000000000002Q6VF78) ;; Placeholder for DonationEscrow
(define-data-var audit-address principal 'SP000000000000000000002Q6VF78) ;; Placeholder for AuditTrail
(define-data-var metrics-address principal 'SP000000000000000000002Q6VF78) ;; Placeholder for ImpactMetrics

;; Data Maps
;; Project Milestones: project-id -> list of milestones
(define-map project-milestones
  { project-id: uint }
  { milestones: (list 10 
      {
        id: uint,
        description: (string-utf8 500),
        target-block: uint,
        release-percentage: uint, ;; Percentage of total funds to release (sums to 100)
        status: (string-ascii 20), ;; "pending", "submitted", "verified", "rejected"
        proof-hash: (optional (buff 32)),
        verified-at: (optional uint),
        impact-metrics: (list 5 (tuple (metric-name (string-ascii 50)) (value uint)))
      })
  })

;; Project Status: project-id -> status
(define-map project-status
  { project-id: uint }
  { 
    owner: principal,
    total-milestones: uint,
    completed-milestones: uint,
    is-active: bool,
    total-funds: uint, ;; Cached total from escrow
    released-funds: uint
  })

;; Private Functions
(define-private (is-project-owner (project-id uint) (caller principal))
  (match (map-get? project-status {project-id: project-id})
    status (is-eq (get owner status) caller)
    false
  ))

(define-private (get-milestone-index (project-id uint) (milestone-id uint))
  (let ((milestones-opt (map-get? project-milestones {project-id: project-id})))
    (match milestones-opt
      data (fold find-milestone-index (get milestones data) {index: (some u0), found: false, target: milestone-id})
      {index: none, found: false, target: milestone-id}
    )))

(define-private (find-milestone-index (milestone 
    {
      id: uint,
      description: (string-utf8 500),
      target-block: uint,
      release-percentage: uint,
      status: (string-ascii 20),
      proof-hash: (optional (buff 32)),
      verified-at: (optional uint),
      impact-metrics: (list 5 (tuple (metric-name (string-ascii 50)) (value uint)))
    }) 
    (acc {index: (optional uint), found: bool, target: uint}))
  (if (get found acc)
    acc
    (if (is-eq (get id milestone) (get target acc))
      (merge acc {found: true})
      (merge acc {index: (some (+ u1 (unwrap-panic (get index acc)) ))})
    )))

(define-private (update-milestone-status (project-id uint) (milestone-id uint) (new-status (string-ascii 20)) (proof (optional (buff 32))) (verified-time (optional uint)))
  (let ((milestones-opt (map-get? project-milestones {project-id: project-id})))
    (match milestones-opt
      data 
        (let ((index-opt (get index (get-milestone-index project-id milestone-id))))
          (match index-opt
            index 
              (let ((old-milestones (get milestones data))
                    (milestone (unwrap-panic (element-at? old-milestones index)))
                    (updated-milestone (merge milestone {status: new-status, proof-hash: proof, verified-at: verified-time})))
                (map-set project-milestones {project-id: project-id}
                  {milestones: (unwrap-panic (replace-at? old-milestones index updated-milestone))})
                (ok true))
            (err ERR-MILESTONE-NOT-FOUND)))
      (err ERR-PROJECT-NOT-FOUND))))

(define-private (log-audit (project-id uint) (milestone-id uint) (action (string-ascii 50)) (details (string-utf8 200)))
  ;; Simulate call to AuditTrail contract
  (print {event: "audit-log", project: project-id, milestone: milestone-id, action: action, details: details, caller: tx-sender})
  (ok true)) ;; In real: (contract-call? .audit-trail log-event ...)

(define-private (update-impact-metrics (project-id uint) (metrics (list 5 (tuple (metric-name (string-ascii 50)) (value uint)))))
  ;; Simulate call to ImpactMetrics contract
  (print {event: "impact-update", project: project-id, metrics: metrics})
  (ok true)) ;; In real: (contract-call? .impact-metrics update-metrics ...)

(define-private (release-funds-from-escrow (project-id uint) (amount uint) (recipient principal))
  ;; Simulate call to DonationEscrow contract
  (print {event: "fund-release", project: project-id, amount: amount, recipient: recipient})
  (ok true)) ;; In real: (contract-call? .donation-escrow release-funds ...)

;; Public Functions
(define-public (create-project-milestones 
  (project-id uint) 
  (milestones (list 10 
    {
      id: uint,
      description: (string-utf8 500),
      target-block: uint,
      release-percentage: uint,
      impact-metrics: (list 5 (tuple (metric-name (string-ascii 50)) (value uint)))
    })))
  (let ((existing (map-get? project-milestones {project-id: project-id}))
        (status-opt (map-get? project-status {project-id: project-id}))
        (total-percent (fold sum-percentages milestones u0)))
    (if (or (is-some existing) (is-none status-opt))
      (err ERR-INVALID-PARAMETERS)
      (if (not (is-project-owner project-id tx-sender))
        (err ERR-NOT-PROJECT-OWNER)
        (if (not (is-eq total-percent u100))
          (err ERR-INVALID-RELEASE-PERCENTAGE)
          (if (> (len milestones) MAX-MILESTONES-PER-PROJECT)
            (err ERR-INVALID-PARAMETERS)
            (begin
              (map-set project-milestones {project-id: project-id}
                {milestones: (map init-milestone milestones)})
              (map-set project-status {project-id: project-id}
                (merge (unwrap-panic status-opt) {total-milestones: (len milestones), is-active: true}))
              (try! (log-audit project-id u0 "milestones-created" "Project milestones initialized"))
              (ok true))))))))

(define-private (init-milestone (m 
  {
    id: uint,
    description: (string-utf8 500),
    target-block: uint,
    release-percentage: uint,
    impact-metrics: (list 5 (tuple (metric-name (string-ascii 50)) (value uint)))
  }))
  (merge m {status: "pending", proof-hash: none, verified-at: none}))

(define-private (sum-percentages (m 
  {
    id: uint,
    description: (string-utf8 500),
    target-block: uint,
    release-percentage: uint,
    impact-metrics: (list 5 (tuple (metric-name (string-ascii 50)) (value uint)))
  }) (acc uint))
  (+ acc (get release-percentage m)))

(define-public (submit-milestone-proof (project-id uint) (milestone-id uint) (proof-hash (buff 32)))
  (let ((status-opt (map-get? project-status {project-id: project-id})))
    (match status-opt
      status
        (if (not (is-project-owner project-id tx-sender))
          (err ERR-NOT-PROJECT-OWNER)
          (if (not (get is-active status))
            (err ERR-PROJECT_COMPLETED)
            (let ((milestone-opt (get-milestone project-id milestone-id)))
              (match milestone-opt
                milestone
                  (if (not (is-eq (get status milestone) "pending"))
                    (err ERR-INVALID-MILESTONE-STATUS)
                    (begin
                      (try! (update-milestone-status project-id milestone-id "submitted" (some proof-hash) none))
                      (try! (log-audit project-id milestone-id "proof-submitted" (unwrap-panic (as-max-len? (concat "Proof hash: " proof-hash) u200))))
                      (ok true)))
                (err ERR-MILESTONE-NOT-FOUND)))))
      (err ERR-PROJECT-NOT-FOUND))))

(define-public (verify-milestone (project-id uint) (milestone-id uint) (oracle-verified bool))
  (if (not (is-eq tx-sender (var-get oracle-address)))
    (err ERR-UNAUTHORIZED)
    (let ((status-opt (map-get? project-status {project-id: project-id})))
      (match status-opt
        status
          (let ((milestone-opt (get-milestone project-id milestone-id)))
            (match milestone-opt
              milestone
                (if (not (is-eq (get status milestone) "submitted"))
                  (err ERR-INVALID-MILESTONE-STATUS)
                  (if (not oracle-verified)
                    (begin
                      (try! (update-milestone-status project-id milestone-id "rejected" (get proof-hash milestone) none))
                      (try! (log-audit project-id milestone-id "verification-rejected" "Oracle rejected proof"))
                      (ok false))
                    (let ((release-amount (/ (* (get release-percentage milestone) (get total-funds status)) u100))
                          (new-completed (+ (get completed-milestones status) u1)))
                      (if (< (get total-funds status) release-amount)
                        (err ERR-INSUFFICIENT-FUNDS)
                        (begin
                          (try! (update-milestone-status project-id milestone-id "verified" (get proof-hash milestone) (some block-height)))
                          (try! (release-funds-from-escrow project-id release-amount (get owner status)))
                          (try! (update-impact-metrics project-id (get impact-metrics milestone)))
                          (map-set project-status {project-id: project-id}
                            (merge status {completed-milestones: new-completed, released-funds: (+ (get released-funds status) release-amount)}))
                          (if (is-eq new-completed (get total-milestones status))
                            (map-set project-status {project-id: project-id}
                              (merge status {is-active: false}))
                            true)
                          (try! (log-audit project-id milestone-id "verification-approved" (concat "Released " (int-to-ascii release-amount))))
                          (ok true))))))
              (err ERR-MILESTONE-NOT-FOUND)))
        (err ERR-PROJECT-NOT-FOUND)))))

;; Read-Only Functions
(define-read-only (get-project-milestones (project-id uint))
  (map-get? project-milestones {project-id: project-id}))

(define-read-only (get-project-status (project-id uint))
  (map-get? project-status {project-id: project-id}))

(define-read-only (get-milestone (project-id uint) (milestone-id uint))
  (let ((milestones-opt (map-get? project-milestones {project-id: project-id})))
    (match milestones-opt
      data (filter (lambda (m) (is-eq (get id m) milestone-id)) (get milestones data))
      none)))

;; Admin Functions
(define-public (set-oracle-address (new-oracle principal))
  (if (is-eq tx-sender (var-get contract-owner))
    (ok (var-set oracle-address new-oracle))
    ERR-UNAUTHORIZED))

(define-public (set-escrow-address (new-escrow principal))
  (if (is-eq tx-sender (var-get contract-owner))
    (ok (var-set escrow-address new-escrow))
    ERR-UNAUTHORIZED))

(define-public (set-audit-address (new-audit principal))
  (if (is-eq tx-sender (var-get contract-owner))
    (ok (var-set audit-address new-audit))
    ERR-UNAUTHORIZED))

(define-public (set-metrics-address (new-metrics principal))
  (if (is-eq tx-sender (var-get contract-owner))
    (ok (var-set metrics-address new-metrics))
    ERR-UNAUTHORIZED))

;; Initialization (for testing, assume projects are created externally via ProjectFactory)
;; For mock purposes, add a test function to init a project status
(define-public (test-init-project (project-id uint) (owner principal) (total-funds uint))
  (if (is-eq tx-sender (var-get contract-owner))
    (begin
      (map-set project-status {project-id: project-id}
        {owner: owner, total-milestones: u0, completed-milestones: u0, is-active: true, total-funds: total-funds, released-funds: u0})
      (ok true))
    ERR-UNAUTHORIZED))