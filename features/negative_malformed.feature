Feature: Malformed Input Handling
  As a Liquid API consumer
  I want the API to reject badly formatted inputs clearly
  So that I can build robust error handling in my clients

  # Status codes confirmed by manual probing — see INVESTIGATION.md §Malformed-*
  # Esplora validates input format before the chain index is consulted (fast-fail with 400).

  Scenario Outline: Malformed inputs are rejected with 400 Bad Request
    Given the Liquid API is available
    When I send a raw GET request to "<path>"
    Then the response status should be 400

    Examples:
      | path                      |
      | /block/not-a-valid-hash   |
      | /tx/not-a-valid-txid      |
      | /block-height/abc         |
