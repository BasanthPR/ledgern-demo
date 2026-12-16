# Reference values for the LedgerN demo, checked two ways.
# Run: Rscript gold/binary_gold.R
# Requires rpact 4.4.0 (recorded with R 4.6.0). Stops with an error on any mismatch.

suppressPackageStartupMessages(library(rpact))

check <- function(label, treatment, control, per_arm_expected) {
  base_n <- power.prop.test(p1 = treatment, p2 = control, sig.level = 0.05,
                            power = 0.80, strict = FALSE)$n
  rp <- getSampleSizeRates(sided = 2, alpha = 0.05, beta = 0.20, thetaH0 = 0,
                           pi1 = treatment, pi2 = control, allocationRatioPlanned = 1)
  rpact_total <- as.numeric(rp$numberOfSubjects)[1]
  cat(sprintf("%-14s base R per arm %.6f | rpact total %.6f | released %d\n",
              label, base_n, rpact_total, 2 * per_arm_expected))
  stopifnot(ceiling(base_n) == per_arm_expected,
            ceiling(rpact_total / 2) == per_arm_expected,
            abs(rpact_total - 2 * base_n) < 0.01)
}

check("demo v1", 0.40, 0.25, 152)
check("demo v2", 0.37, 0.25, 232)
check("separate case", 0.40, 0.30, 356)

stale <- power.prop.test(n = 152, p1 = 0.37, p2 = 0.25, sig.level = 0.05, strict = FALSE)$power
cat(sprintf("stale 304 under v2 inputs: power %.4f\n", stale))
stopifnot(abs(stale - 0.6196) < 0.0005)

# H2: continuous non-inferiority worked example.
h2 <- getSampleSizeMeans(sided = 1, alpha = 0.025, beta = 0.2, thetaH0 = -12,
                         alternative = 0, stDev = 14)
h2_total <- as.numeric(h2$numberOfSubjects)[1]
cat(sprintf("H2 unrounded total %.3f\n", h2_total))
stopifnot(abs(h2_total - 44.737) < 0.001)

for (case in list(c(44, 0.7931), c(46, 0.8113))) {
  p <- getPowerMeans(sided = 1, alpha = 0.025, thetaH0 = -12, alternative = 0,
                     stDev = 14, maxNumberOfSubjects = case[1])
  got <- as.numeric(p$overallReject)[1]
  cat(sprintf("H2 power at %d: %.4f\n", case[1], got))
  stopifnot(abs(got - case[2]) < 0.0001)
}

cat("R", as.character(getRversion()), "rpact", as.character(packageVersion("rpact")), ": all checks passed\n")
