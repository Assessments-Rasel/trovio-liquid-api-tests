Feature: Missing Resource Handling
  As a Liquid API consumer
  I want the API to return a clear not-found response for absent resources
  So that I can distinguish missing data from bad requests

  Scenario: Valid transaction ID format with no matching chain record returns 404
    Given the Liquid API is available
    When I request a transaction with a valid but non-existent ID
    Then the response status should be 404
    # This ID is 64 valid hex chars — it passes format validation and reaches the index.
    # Contrast with the 400 cases above: those fail before the chain is consulted.
    # See INVESTIGATION.md §Missing-resource for ID construction rationale.
