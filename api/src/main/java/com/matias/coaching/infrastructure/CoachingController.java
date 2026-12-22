// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.infrastructure;

import com.matias.coaching.application.AcceptCoachingLink;
import com.matias.coaching.application.CoachSyncOrchestrator;
import com.matias.coaching.application.CreateInviteCode;
import com.matias.coaching.application.EndCoachingLink;
import com.matias.coaching.application.LinkView;
import com.matias.coaching.application.ListCoachChanges;
import com.matias.coaching.application.ListCoachingLinks;
import com.matias.coaching.application.RedeemInviteCode;
import com.matias.coaching.domain.CoachChange;
import com.matias.coaching.domain.LinkStatus;
import com.matias.identity.api.CurrentUserProvider;
import com.matias.shared.idempotency.IdempotentResponses;
import com.matias.sync.api.SyncOperation;
import com.matias.sync.api.SyncPage;
import com.matias.sync.api.SyncResult;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/coaching")
class CoachingController {

  record RedeemRequest(@NotBlank @Size(max = 20) String code) {}

  record AcceptRequest(@NotBlank @Size(max = 40) String authorizationVersion) {}

  record PushRequest(@NotNull List<SyncOperation> operations) {}

  record PushResponse(List<SyncResult> results) {}

  enum LinkRole {
    ATHLETE,
    COACH
  }

  record LinkBody(
      UUID id,
      LinkRole role,
      UUID personId,
      String personName,
      LinkStatus status,
      Instant createdAt,
      Instant acceptedAt) {

    static LinkBody from(LinkView view) {
      return new LinkBody(
          view.link().id(),
          view.asAthlete() ? LinkRole.ATHLETE : LinkRole.COACH,
          view.personId(),
          view.personName(),
          view.link().status(),
          view.link().createdAt(),
          view.link().acceptedAt());
    }
  }

  record LinksBody(List<LinkBody> links) {}

  record ChangeBody(
      UUID id,
      UUID coachId,
      String coachName,
      String entity,
      UUID entityId,
      Map<String, Object> before,
      Map<String, Object> after,
      Instant changedAt) {

    static ChangeBody from(CoachChange c, Map<UUID, String> names) {
      return new ChangeBody(
          c.id(),
          c.coachId(),
          names.get(c.coachId()),
          c.entity(),
          c.entityId(),
          c.before(),
          c.after(),
          c.changedAt());
    }
  }

  record ChangesBody(List<ChangeBody> items, String nextCursor) {}

  private final CreateInviteCode createCode;
  private final RedeemInviteCode redeemCode;
  private final ListCoachingLinks listLinks;
  private final AcceptCoachingLink acceptLink;
  private final EndCoachingLink endLink;
  private final ListCoachChanges listChanges;
  private final CoachSyncOrchestrator sync;
  private final CurrentUserProvider currentUser;
  private final IdempotentResponses idempotent;

  CoachingController(
      CreateInviteCode createCode,
      RedeemInviteCode redeemCode,
      ListCoachingLinks listLinks,
      AcceptCoachingLink acceptLink,
      EndCoachingLink endLink,
      ListCoachChanges listChanges,
      CoachSyncOrchestrator sync,
      CurrentUserProvider currentUser,
      IdempotentResponses idempotent) {
    this.createCode = createCode;
    this.redeemCode = redeemCode;
    this.listLinks = listLinks;
    this.acceptLink = acceptLink;
    this.endLink = endLink;
    this.listChanges = listChanges;
    this.sync = sync;
    this.currentUser = currentUser;
    this.idempotent = idempotent;
  }

  @PostMapping("/invite-code")
  ResponseEntity<String> createCode(
      @RequestHeader(name = "Idempotency-Key", required = false) String key) {
    UUID me = me();
    return idempotent.run(me, key, "invite-code", 201, () -> createCode.execute(me));
  }

  @GetMapping("/links")
  LinksBody links() {
    return new LinksBody(listLinks.execute(me()).stream().map(LinkBody::from).toList());
  }

  @PostMapping("/links")
  ResponseEntity<String> redeem(
      @RequestHeader(name = "Idempotency-Key", required = false) String key,
      @RequestBody @Valid RedeemRequest request) {
    UUID me = me();
    return idempotent.run(
        me, key, request, 201, () -> LinkBody.from(redeemCode.execute(me, request.code())));
  }

  @PostMapping("/links/{id}/accept")
  ResponseEntity<Void> accept(@PathVariable UUID id, @RequestBody @Valid AcceptRequest request) {
    acceptLink.execute(me(), id, request.authorizationVersion());
    return ResponseEntity.noContent().build();
  }

  @DeleteMapping("/links/{id}")
  ResponseEntity<Void> end(@PathVariable UUID id) {
    endLink.execute(me(), id);
    return ResponseEntity.noContent().build();
  }

  @GetMapping("/changes")
  ChangesBody changes(@RequestParam(required = false) String cursor) {
    ListCoachChanges.Page page = listChanges.execute(me(), cursor);
    return new ChangesBody(
        page.changes().stream().map(c -> ChangeBody.from(c, page.coachNames())).toList(),
        page.nextCursor());
  }

  @GetMapping("/athletes/{athleteId}/sync/pull")
  SyncPage pull(@PathVariable UUID athleteId, @RequestParam(required = false) String cursor) {
    return sync.pull(me(), athleteId, cursor);
  }

  @PostMapping("/athletes/{athleteId}/sync/push")
  PushResponse push(@PathVariable UUID athleteId, @RequestBody @Valid PushRequest request) {
    return new PushResponse(sync.push(me(), athleteId, request.operations()));
  }

  private UUID me() {
    return currentUser.current().id();
  }
}
