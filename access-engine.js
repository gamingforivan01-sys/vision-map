
(function () {
  "use strict";

  const RULES_URL = "./data/road-access-rules.json";

  const VEHICLES = [
    "private_car",
    "taxi",
    "e_hailing",
    "bus"
  ];

  let rules = null;
  let loading = null;

  function today() {
    return new Date().toISOString().slice(0, 10);
  }

  function isWithinDates(rule, date) {
    if (rule.startDate && date < rule.startDate) {
      return false;
    }

    if (rule.endDate && date > rule.endDate) {
      return false;
    }

    return true;
  }

  function loadRules() {
    if (rules) return Promise.resolve(rules);
    if (loading) return loading;

    loading = fetch(RULES_URL, {
      cache: "no-store"
    })
      .then(response => {
        if (!response.ok) {
          throw new Error(
            "Road rules unavailable: HTTP " + response.status
          );
        }
        return response.json();
      })
      .then(data => {
        if (
          !data.routingPolicy ||
          !Array.isArray(data.verifiedRoads) ||
          !Array.isArray(data.restrictedSegments) ||
          !Array.isArray(data.advisories)
        ) {
          throw new Error("Invalid road rules structure");
        }

        rules = data;
        return rules;
      })
      .catch(error => {
        loading = null;
        throw error;
      });

    return loading;
  }

  function evaluateSegment(segment, vehicle, date) {
    if (!rules) {
      return {
        status: "HOLD",
        reason: "Road rules have not been loaded."
      };
    }

    if (!segment || !segment.id) {
      return {
        status: "HOLD",
        reason: "Exact road segment ID is missing."
      };
    }

    if (!VEHICLES.includes(vehicle)) {
      return {
        status: "HOLD",
        reason: "Vehicle category is unknown."
      };
    }

    const checkDate = date || today();

    const restriction = rules.restrictedSegments.find(
      item => item.id === segment.id
    );

    if (
      restriction &&
      isWithinDates(restriction, checkDate)
    ) {
      if (
        restriction.enforceable === true &&
        restriction.geometryStatus === "VERIFIED"
      ) {
        return {
          status: "PROHIBITED",
          reason: "Verified active road restriction.",
          ruleId: restriction.id
        };
      }

      return {
        status: "HOLD",
        reason:
          "Restriction exists but exact geometry or enforcement " +
          "has not been verified.",
        ruleId: restriction.id
      };
    }

    const verified = rules.verifiedRoads.find(
      item => item.id === segment.id
    );

    if (!verified) {
      return {
        status: "HOLD",
        reason: "This exact road segment is not verified."
      };
    }

    if (
      verified.status !== "VERIFIED_OPEN" ||
      verified.geometryStatus !== "VERIFIED"
    ) {
      return {
        status: "HOLD",
        reason: "Road access verification is incomplete."
      };
    }

    if (
      verified.validFrom &&
      checkDate < verified.validFrom
    ) {
      return {
        status: "HOLD",
        reason: "Road verification is not yet effective."
      };
    }

    if (
      verified.validTo &&
      checkDate > verified.validTo
    ) {
      return {
        status: "HOLD",
        reason: "Road verification has expired."
      };
    }

    if (
      !Array.isArray(verified.allowedVehicles) ||
      !verified.allowedVehicles.includes(vehicle)
    ) {
      return {
        status: "HOLD",
        reason: "Vehicle permission is not verified."
      };
    }

    return {
      status: "VERIFIED_OPEN",
      reason: "Road and vehicle access are verified.",
      ruleId: verified.id
    };
  }

  function evaluateRoute(segments, vehicle, date) {
    if (!Array.isArray(segments) || segments.length === 0) {
      return {
        status: "HOLD",
        approved: false,
        reason: "Route has no verifiable road segments.",
        results: []
      };
    }

    const results = segments.map(segment =>
      evaluateSegment(segment, vehicle, date)
    );

    const blocked = results.some(
      result => result.status === "PROHIBITED"
    );

    const uncertain = results.some(
      result => result.status !== "VERIFIED_OPEN"
    );

    if (blocked) {
      return {
        status: "PROHIBITED",
        approved: false,
        reason: "Route contains a prohibited road segment.",
        results
      };
    }

    if (uncertain) {
      return {
        status: "HOLD",
        approved: false,
        reason: "One or more road segments are unverified.",
        results
      };
    }

    return {
      status: "VERIFIED_OPEN",
      approved: true,
      reason: "All road segments passed access verification.",
      results
    };
  }

  function getAdvisories(roadName, date) {
    if (!rules) return [];

    const checkDate = date || today();

    return rules.advisories.filter(item =>
      item.roadName === roadName &&
      isWithinDates(item, checkDate)
    );
  }

  window.VisionMapAccessEngine = {
    version: "0.9.0",
    loadRules,
    evaluateSegment,
    evaluateRoute,
    getAdvisories,
    getVehicles: () => [...VEHICLES],
    getRules: () => rules
  };

  console.info(
    "VISION MAP Road Access Engine 0.9 registered."
  );
})();
