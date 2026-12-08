Feature: Live Chain Tip Height
  As a Liquid network observer
  I want to query the current chain tip height
  So that I can confirm the API is live and returning real-time data

  Scenario: Tip height endpoint returns a positive integer
    Given the Liquid API is available
    When I request the current tip height
    Then the tip height should be a positive integer
    # The exact value is not checked — it increases with every new Liquid block
